import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { db, queries } from './db';
import { parseStockPdf } from './services/pdfParser';

const app = express();
app.use(cors());
app.use(express.json());

// Set up multer for memory storage file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Health check endpoints
app.get('/health', (req, res) => res.status(200).json({ status: 'healthy', timestamp: new Date().toISOString() }));
app.get('/ping', (req, res) => res.status(200).send('pong'));

/** Symbols may contain '/' (e.g. GBILD86/87). Express 5 wildcards can return string | string[]. */
const pathSymbol = (value: string | string[] | undefined) => {
  const raw = Array.isArray(value) ? value.join('/') : String(value ?? '');
  try {
    return decodeURIComponent(raw).toUpperCase().trim();
  } catch {
    return raw.toUpperCase().trim();
  }
};

// --- COMPANIES ENDPOINTS ---

const normalizeCompany = (row: any) => {
  if (!row) return row;
  return {
    ...row,
    showInSlideShow: row.showInSlideShow === 1 || row.showInSlideShow === true,
    tradingStartDate: row.tradingStartDate ?? null,
    isStarred: row.isStarred === 1 || row.isStarred === true,
    lastTradedPrice:
      row.lastTradedPrice === null || row.lastTradedPrice === undefined
        ? null
        : Number(row.lastTradedPrice),
  };
};

// Helper: ensure sector row exists and link company ↔ sector
const linkCompanyToSector = (companyid: number | bigint, sectorName: string) => {
  const sector = sectorName.trim();
  db.prepare(queries.insertSector).run(sector);
  const sectorRow = db.prepare(queries.getSectorByName).get(sector) as { sectorid: number };
  db.prepare(queries.deleteCompanyPerSectorByCompany).run(companyid);
  db.prepare(queries.insertCompanyPerSector).run(companyid, sectorRow.sectorid);
};

// 1. Get all companies
app.get('/api/companies', (req, res) => {
  try {
    const stmt = db.prepare(queries.getCompanies);
    const companies = stmt.all().map(normalizeCompany);
    res.json(companies);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch companies' });
  }
});

// 2. Add a new company (+ CompanyPerSector link)
app.post('/api/companies', (req, res) => {
  const { symbol, name, sector, showInSlideShow, tradingStartDate } = req.body;
  if (!symbol || !name || !sector) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const flag = showInSlideShow === false || showInSlideShow === 0 ? 0 : 1;
  const startDate =
    tradingStartDate && String(tradingStartDate).trim()
      ? String(tradingStartDate).trim().slice(0, 10)
      : null;

  try {
    const insertCompany = db.transaction(() => {
      const info = db.prepare(queries.insertCompany).run(
        symbol.toUpperCase().trim(),
        name.trim(),
        flag,
        startDate
      );
      linkCompanyToSector(info.lastInsertRowid, sector);
      return info.lastInsertRowid;
    });

    insertCompany();
    const comp = db.prepare(queries.getCompanyBySymbol).get(symbol.toUpperCase().trim());
    res.status(201).json(normalizeCompany(comp));
  } catch (err: any) {
    if (err.message && err.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'Company symbol already exists' });
    } else {
      console.error('Failed to add company:', err);
      res.status(500).json({ error: 'Failed to add company' });
    }
  }
});

// 3. Update company name and sector (symbol is immutable)
app.put('/api/companies/*symbol', (req, res) => {
  const symbol = pathSymbol(req.params.symbol);
  const { name, sector, showInSlideShow, tradingStartDate, isStarred } = req.body;

  if (!name || !sector) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    const existing = db.prepare(queries.getCompanyBySymbol).get(symbol) as
      | {
          companyid: number;
          showInSlideShow?: number | boolean;
          tradingStartDate?: string | null;
          isStarred?: number | boolean;
        }
      | undefined;
    if (!existing) {
      return res.status(404).json({ error: 'Company not found' });
    }

    const flag =
      showInSlideShow === undefined
        ? existing.showInSlideShow === 0 || existing.showInSlideShow === false
          ? 0
          : 1
        : showInSlideShow === false || showInSlideShow === 0
          ? 0
          : 1;

    const startDate =
      tradingStartDate === undefined
        ? existing.tradingStartDate ?? null
        : tradingStartDate && String(tradingStartDate).trim()
          ? String(tradingStartDate).trim().slice(0, 10)
          : null;

    const starred =
      isStarred === undefined
        ? existing.isStarred === 1 || existing.isStarred === true
          ? 1
          : 0
        : isStarred === true || isStarred === 1
          ? 1
          : 0;

    const updateCompany = db.transaction(() => {
      db.prepare(queries.updateCompany).run(name.trim(), flag, startDate, starred, symbol);
      linkCompanyToSector(existing.companyid, sector);
    });

    updateCompany();
    const updated = db.prepare(queries.getCompanyBySymbol).get(symbol);
    res.json(normalizeCompany(updated));
  } catch (err) {
    console.error('Failed to update company:', err);
    res.status(500).json({ error: 'Failed to update company' });
  }
});

// 4. Delete a company
app.delete('/api/companies/*symbol', (req, res) => {
  const symbol = pathSymbol(req.params.symbol);

  try {
    const existing = db.prepare(queries.getCompanyBySymbol).get(symbol);
    if (!existing) {
      return res.status(404).json({ error: 'Company not found' });
    }

    const txCount = db.prepare(queries.countCompanyTransactions).get(symbol, symbol) as { count: number };
    if (txCount && txCount.count > 0) {
      return res.status(400).json({
        error: `Cannot delete company with ${txCount.count} linked transaction(s). Remove related bills first.`
      });
    }

    db.prepare(queries.deleteCompany).run(symbol);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete company' });
  }
});

// 5. Get all unique sectors
app.get('/api/sectors', (req, res) => {
  try {
    const stmt = db.prepare(queries.getSectors);
    const sectors = stmt.all() as { sector: string }[];
    res.json(sectors.map(s => s.sector));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch sectors' });
  }
});

// --- BILLS ENDPOINTS ---

// 1. Get all bills
app.get('/api/bills', (req, res) => {
  try {
    const stmt = db.prepare(queries.getBills);
    const bills = stmt.all();
    res.json(bills);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch bills' });
  }
});

// 2. Get single bill with transactions
app.get('/api/bills/:id', (req, res) => {
  const billid = Number(req.params.id);
  try {
    const bill = db.prepare(queries.getBillById).get(billid) as any;
    if (!bill) {
      return res.status(404).json({ error: 'Bill not found' });
    }
    const transactions = db.prepare(queries.getBillTransactions).all(billid, billid);
    res.json({
      ...bill,
      transactions
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch bill details' });
  }
});

// Shared helper: insert nested purchase/sales line items for a bill
const insertBillLineItems = (
  billid: number | bigint,
  transactions: any[],
  type: string,
  isIpo: boolean
) => {
  const insertPurchaseStmt = db.prepare(queries.insertPurchaseBill);
  const insertSalesStmt = db.prepare(queries.insertSalesBill);

  for (const tx of transactions) {
    const symbolUpper = String(tx.symbol || '').toUpperCase().trim();
    if (!symbolUpper) {
      throw new Error('Each transaction row requires a stock symbol');
    }

    let company = db.prepare(queries.getCompanyBySymbol).get(symbolUpper) as any;

    // Auto-create company if symbol doesn't exist yet
    if (!company) {
      const companyName = tx.companyName || `${symbolUpper} Corporation`;
      const companyInfo = db.prepare(queries.insertCompany).run(symbolUpper, companyName);
      linkCompanyToSector(companyInfo.lastInsertRowid, 'Others');
      company = { companyid: companyInfo.lastInsertRowid };
    }

    const quantity = Number(tx.quantity) || 0;
    const rate = Number(tx.rate) || 0;
    const amount = Number(tx.amount) || quantity * rate;
    // IPO buy bills have no commission, no SEBO fee and no transaction number
    const commAmt = isIpo ? 0 : (Number(tx.commAmt) || 0);
    const seboComm = isIpo ? 0 : (Number(tx.seboComm) || 0);
    const effRate = Number(tx.effRate) || rate;
    const total = Number(tx.total) || amount;
    const coQty = Number(tx.coQty) || 0;
    const coAmt = Number(tx.coAmt) || 0;
    const transactionNo = isIpo ? null : (tx.transactionNo || null);
    // DP charge (IPO buys carry none)
    const dpAmt = isIpo ? 0 : (Number(tx.dpAmt) || 0);
    // Per-row bank transfer charge (SELL only)
    const bankCharge = Number(tx.bankCharge) || 0;

    if (type === 'BUY') {
      insertPurchaseStmt.run(
        billid,
        company.companyid,
        transactionNo,
        quantity,
        rate,
        amount,
        commAmt,
        Number(tx.ntAmt) || 0,
        seboComm,
        dpAmt,
        effRate,
        total,
        coQty,
        coAmt
      );
    } else {
      insertSalesStmt.run(
        billid,
        company.companyid,
        transactionNo,
        quantity,
        rate,
        amount,
        commAmt,
        Number(tx.cgt) || 0,
        seboComm,
        dpAmt,
        bankCharge,
        effRate,
        total,
        coQty,
        coAmt,
        tx.payout || null
      );
    }
  }
};

// 3. Add a new bill with nested purchase/sales line items
app.post('/api/bills', (req, res) => {
  const {
    type, bill_number, bill_date, clearance_date, share_amount, share_quantity,
    sebo_commission, nepse_commission, sebon_regulatory_fee, broker_commission,
    dp_amount, total_commission, closeout_amount, bank_charge,
    
    // Type specific summary (stored on Bills)
    name_transfer_amount, net_receivable_amount, net_receivable_less_closeout,
    capital_gain_tax, net_payable_amount, net_payable_less_closeout,

    is_ipo,

    transactions
  } = req.body;

  // IPO only applies to BUY bills
  const isIpo = type === 'BUY' && !!is_ipo;

  if (!type || !bill_number || !bill_date || !transactions || !Array.isArray(transactions)) {
    return res.status(400).json({ error: 'Missing required bill fields' });
  }

  if (transactions.length === 0) {
    return res.status(400).json({ error: 'At least one transaction row is required' });
  }

  // Atomically execute inserts using a db transaction
  const insertBillTransaction = db.transaction(() => {
    // 1. Insert into Bills table (header + summary)
    const insertBillStmt = db.prepare(queries.insertBill);
    const info = insertBillStmt.run(
      type,
      bill_number,
      bill_date,
      clearance_date || null,
      Number(share_amount) || 0,
      Number(share_quantity) || 0,
      Number(sebo_commission) || 0,
      Number(nepse_commission) || 0,
      Number(sebon_regulatory_fee) || 0,
      Number(broker_commission) || 0,
      Number(dp_amount) || 0,
      Number(total_commission) || 0,
      Number(closeout_amount) || 0,
      type === 'SELL' ? (Number(bank_charge) || 0) : 0,
      isIpo ? 1 : 0,
      type === 'BUY' ? (Number(name_transfer_amount) || 0) : 0,
      type === 'BUY' ? (Number(net_receivable_amount) || 0) : 0,
      type === 'BUY' ? (Number(net_receivable_less_closeout) || 0) : 0,
      type === 'SELL' ? (Number(capital_gain_tax) || 0) : 0,
      type === 'SELL' ? (Number(net_payable_amount) || 0) : 0,
      type === 'SELL' ? (Number(net_payable_less_closeout) || 0) : 0
    );
    const billid = info.lastInsertRowid;

    // 2. Insert each line into PurchaseBills or SalesBills
    insertBillLineItems(billid, transactions, type, isIpo);

    return billid;
  });

  try {
    const newBillId = insertBillTransaction();
    res.status(201).json({ success: true, billid: newBillId });
  } catch (err: any) {
    console.error('Failed to save bill:', err);
    if (err.message && err.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'Bill number already exists' });
    } else {
      res.status(500).json({ error: err.message || 'Failed to save bill' });
    }
  }
});

// 3b. Update an existing bill (replaces header + all nested line items)
app.put('/api/bills/:id', (req, res) => {
  const billid = Number(req.params.id);
  const {
    type, bill_number, bill_date, clearance_date, share_amount, share_quantity,
    sebo_commission, nepse_commission, sebon_regulatory_fee, broker_commission,
    dp_amount, total_commission, closeout_amount, bank_charge,
    name_transfer_amount, net_receivable_amount, net_receivable_less_closeout,
    capital_gain_tax, net_payable_amount, net_payable_less_closeout,
    is_ipo,
    transactions
  } = req.body;

  const isIpo = type === 'BUY' && !!is_ipo;

  if (!billid || !type || !bill_number || !bill_date || !transactions || !Array.isArray(transactions)) {
    return res.status(400).json({ error: 'Missing required bill fields' });
  }
  if (transactions.length === 0) {
    return res.status(400).json({ error: 'At least one transaction row is required' });
  }

  const existing = db.prepare(queries.getBillById).get(billid);
  if (!existing) {
    return res.status(404).json({ error: 'Bill not found' });
  }

  const updateBillTransaction = db.transaction(() => {
    // 1. Update the Bills header/summary row
    db.prepare(queries.updateBill).run(
      type,
      bill_number,
      bill_date,
      clearance_date || null,
      Number(share_amount) || 0,
      Number(share_quantity) || 0,
      Number(sebo_commission) || 0,
      Number(nepse_commission) || 0,
      Number(sebon_regulatory_fee) || 0,
      Number(broker_commission) || 0,
      Number(dp_amount) || 0,
      Number(total_commission) || 0,
      Number(closeout_amount) || 0,
      type === 'SELL' ? (Number(bank_charge) || 0) : 0,
      isIpo ? 1 : 0,
      type === 'BUY' ? (Number(name_transfer_amount) || 0) : 0,
      type === 'BUY' ? (Number(net_receivable_amount) || 0) : 0,
      type === 'BUY' ? (Number(net_receivable_less_closeout) || 0) : 0,
      type === 'SELL' ? (Number(capital_gain_tax) || 0) : 0,
      type === 'SELL' ? (Number(net_payable_amount) || 0) : 0,
      type === 'SELL' ? (Number(net_payable_less_closeout) || 0) : 0,
      billid
    );

    // 2. Replace all line items
    db.prepare(queries.deletePurchaseBillsByBill).run(billid);
    db.prepare(queries.deleteSalesBillsByBill).run(billid);
    insertBillLineItems(billid, transactions, type, isIpo);
  });

  try {
    updateBillTransaction();
    res.json({ success: true, billid });
  } catch (err: any) {
    console.error('Failed to update bill:', err);
    if (err.message && err.message.includes('UNIQUE constraint failed')) {
      res.status(400).json({ error: 'Bill number already exists' });
    } else {
      res.status(500).json({ error: err.message || 'Failed to update bill' });
    }
  }
});

// 4. Delete a bill (cascades purchase/sales line items automatically)
app.delete('/api/bills/:id', (req, res) => {
  const billid = Number(req.params.id);
  try {
    const stmt = db.prepare(queries.deleteBill);
    stmt.run(billid);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete bill' });
  }
});

// --- PORTFOLIO & DASHBOARD ENDPOINTS ---

// 1. Get portfolio (Aggregated holdings)
app.get('/api/portfolio', (req, res) => {
  try {
    const portfolio = db.prepare(queries.getPortfolio).all();
    res.json(portfolio);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch portfolio' });
  }
});

// 2. Get Dashboard metrics
app.get('/api/dashboard', (req, res) => {
  try {
    const totalSpent = (db.prepare(queries.getDashboardSpent).get() as { totalSpent: number | null })?.totalSpent || 0;
    const totalEarned = (db.prepare(queries.getDashboardEarned).get() as { totalEarned: number | null })?.totalEarned || 0;

    const portfolio = db.prepare(queries.getPortfolio).all() as any[];
    const investedAmount = portfolio.reduce((acc, p) => acc + (p.totalQuantity * (p.averageBuyPrice || 0)), 0);

    const netBalanceStatus = totalEarned - totalSpent;

    res.json({
      investedAmount: investedAmount || 0,
      netBalanceStatus: netBalanceStatus || 0,
      totalSpent: totalSpent || 0,
      totalEarned: totalEarned || 0
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch dashboard metrics' });
  }
});

// 3. Get Company specifics by symbol
app.get('/api/company/*name', (req, res) => {
  const symbol = pathSymbol(req.params.name);
  try {
    const transactions = db.prepare(queries.getCompanyTransactions).all(symbol, symbol);
    const stats = db.prepare(queries.getCompanyStats).get(symbol) as any || {
      totalBoughtShares: 0,
      totalSoldShares: 0,
      totalTransactions: 0,
      netProfitLoss: 0
    };
    const company = normalizeCompany(db.prepare(queries.getCompanyBySymbol).get(symbol) as any);

    res.json({
      symbol,
      name: company?.name || '',
      sector: company?.sector || 'Others',
      showInSlideShow: company?.showInSlideShow ?? true,
      tradingStartDate: company?.tradingStartDate ?? null,
      lastTradedPrice: company?.lastTradedPrice ?? null,
      isStarred: company?.isStarred ?? false,
      stats: {
        totalBoughtShares: stats.totalBoughtShares || 0,
        totalSoldShares: stats.totalSoldShares || 0,
        totalTransactions: stats.totalTransactions || 0,
        netProfitLoss: stats.netProfitLoss || 0,
      },
      transactions
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch company details' });
  }
});

// 4. PDF upload and parse
app.post('/api/transactions/parse-pdf', upload.single('bill'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No PDF bill uploaded' });
  }

  try {
    const parsedBill = await parseStockPdf(req.file.buffer);
    
    // Check if the parsed transaction symbols match existing companies in database
    const enrichedTransactions = parsedBill.transactions.map((tx) => {
      // Look up company name in DB (case-insensitive substring match)
      const queryStr = `%${tx.companyName.trim()}%`;
      const matches = db.prepare(
        "SELECT * FROM Companies WHERE name LIKE ? OR ? LIKE '%' || name || '%'"
      ).all(queryStr, tx.companyName);
      
      let symbol = tx.symbol;
      let isExisting = false;

      if (matches.length > 0) {
        symbol = (matches[0] as any).symbol;
        isExisting = true;
      }

      return {
        ...tx,
        symbol,
        isExistingCompany: isExisting
      };
    });

    res.json({
      ...parsedBill,
      transactions: enrichedTransactions
    });
  } catch (err: any) {
    console.error('PDF parsing error:', err);
    res.status(500).json({ error: `Failed to parse PDF bill: ${err.message}` });
  }
});

const PORT = process.env.PORT || 5001;
const server = app.listen(PORT, () => {
  console.log(`Listening to port no: ${PORT}`);
});

server.on('error', (err: any) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Error: Port ${PORT} is already in use. Please check if another process or macOS AirPlay Receiver is using it.`);
  } else {
    console.error(`Server error:`, err);
  }
});

export default app;
