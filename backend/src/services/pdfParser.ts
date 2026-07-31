import { PDFParse } from 'pdf-parse';

export interface ParsedTransactionRow {
  transactionNo: string;
  companyName: string;
  symbol: string;
  quantity: number;
  rate: number;
  amount: number;
  commRate: number;
  commAmt: number;
  seboComm: number;
  effRate: number;
  total: number;
  coQty: number;
  coAmt: number;
  ntAmt: number;
  basePrice: number;
  cgt: number;
  payout: string;
}

export interface ParsedBillFull {
  type: 'BUY' | 'SELL';
  billNumber: string;
  billDate: string;
  clearanceDate: string;
  shareAmount: number;
  shareQuantity: number;
  seboCommission: number;
  nepseCommission: number;
  sebonRegulatoryFee: number;
  brokerCommission: number;
  dpAmount: number;
  totalCommission: number;
  closeoutAmount: number;
  nameTransferAmount?: number;
  netReceivableAmount?: number;
  netReceivableLessCloseout?: number;
  capitalGainTax?: number;
  netPayableAmount?: number;
  netPayableLessCloseout?: number;
  transactions: ParsedTransactionRow[];
}

const parseNum = (str?: string | null): number => {
  if (!str) return 0;
  return parseFloat(String(str).replace(/,/g, '').replace(/;/g, '')) || 0;
};

const toIsoDate = (mm: string, dd: string, yyyy: string): string => `${yyyy}-${mm}-${dd}`;

const extractLabeledNumber = (text: string, label: string): number => {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`${escaped}\\s*:?\\s*([\\d,]+\\.?\\d*)`, 'i');
  return parseNum(text.match(re)?.[1]);
};

const guessSymbol = (companyName: string): string => {
  const cleanName = companyName.toUpperCase();
  if (cleanName.includes('NABIL BANK')) return 'NABIL';
  if (cleanName.includes('UPPER TAMAKOSHI')) return 'UPPER';
  if (cleanName.includes('NEPAL INFRASTRUCTURE')) return 'NIFRA';
  if (cleanName.includes('SAHAS URJA')) return 'SAHAS';

  const skip = new Set([
    'LTD', 'LIMITED', 'HYDROPOWER', 'BANK', 'CO', 'CORP',
    'INVESTMENT', 'NEPAL', 'COMPANY', 'AND', 'THE'
  ]);
  const words = cleanName.split(/\s+/).filter((w) => !skip.has(w) && w.length > 1);
  return words[0] || cleanName.slice(0, 6).replace(/\s+/g, '');
};

const normalizeLine = (line: string): string =>
  line.replace(/\t/g, ' ').replace(/\s+/g, ' ').trim();

const parseBuyTransaction = (line: string): ParsedTransactionRow | null => {
  const normalized = normalizeLine(line);
  const match = normalized.match(
    /^(\d{10,})\s+\(([A-Z])\)\s+(.+?)\s+(\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+([\d.]+)\s*%\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+(\d+)\s+([\d,]+\.\d+)$/
  );
  if (!match) return null;

  const companyName = match[3].trim();
  return {
    transactionNo: match[1],
    companyName,
    symbol: guessSymbol(companyName),
    quantity: parseNum(match[4]),
    rate: parseNum(match[5]),
    amount: parseNum(match[6]),
    commRate: parseNum(match[7]),
    commAmt: parseNum(match[8]),
    ntAmt: parseNum(match[9]),
    seboComm: parseNum(match[10]),
    effRate: parseNum(match[11]),
    total: parseNum(match[12]),
    coQty: parseNum(match[13]),
    coAmt: parseNum(match[14]),
    basePrice: 0,
    cgt: 0,
    payout: ''
  };
};

const parseSellTransaction = (line: string): ParsedTransactionRow | null => {
  const normalized = normalizeLine(line);
  const match = normalized.match(
    /^(\d{10,})\s+\(([A-Z])\)\s+(.+?)\s+(\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+([\d.]+)\s*%\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+([\d,]+\.\d+)\s+(\d+)\s+([\d,]+\.\d+)\s+(\S+)$/
  );
  if (!match) return null;

  const companyName = match[3].trim();
  return {
    transactionNo: match[1],
    companyName,
    symbol: guessSymbol(companyName),
    quantity: parseNum(match[4]),
    rate: parseNum(match[5]),
    basePrice: parseNum(match[6]),
    amount: parseNum(match[7]),
    commRate: parseNum(match[8]),
    commAmt: parseNum(match[9]),
    cgt: parseNum(match[10]),
    seboComm: parseNum(match[11]),
    effRate: parseNum(match[12]),
    total: parseNum(match[13]),
    coQty: parseNum(match[14]),
    coAmt: parseNum(match[15]),
    payout: match[16] || 'Yes',
    ntAmt: 0
  };
};

export const parseStockPdf = async (pdfBuffer: Buffer): Promise<ParsedBillFull> => {
  const parser = new PDFParse({ data: pdfBuffer });
  try {
    const data = await parser.getText();
    const text = data.text || '';

    console.log('Extracted PDF Text Length:', text.length);

    let type: 'BUY' | 'SELL' = 'BUY';
    if (/we have sold/i.test(text) || /SellBill Number:/i.test(text)) {
      type = 'SELL';
    }

    let billDate = new Date().toISOString().split('T')[0];
    const dateMatch = text.match(/Bill Date:\s*(\d{2})\/(\d{2})\/(\d{4})/i);
    if (dateMatch) {
      billDate = toIsoDate(dateMatch[1], dateMatch[2], dateMatch[3]);
    }

    let clearanceDate = billDate;
    const clearanceMatch = text.match(/Clearance Date:\s*(\d{2})\/(\d{2})\/(\d{4})/i);
    if (clearanceMatch) {
      clearanceDate = toIsoDate(clearanceMatch[1], clearanceMatch[2], clearanceMatch[3]);
    }

    let billNumber = '';
    const billNoMatch = text.match(/(?:Buy|Sell)Bill Number:\s*(\S+)/i);
    if (billNoMatch) {
      billNumber = billNoMatch[1].trim();
    }

    const shareAmount = extractLabeledNumber(text, 'Share Amount');
    const shareQuantity = extractLabeledNumber(text, 'Share Quantity');
    const seboCommission = extractLabeledNumber(text, 'SEBO Commission');
    const nepseCommission = extractLabeledNumber(text, 'NEPSE Commission');
    const sebonRegulatoryFee = extractLabeledNumber(text, 'SEBON Regulatory Fee');
    const brokerCommission = extractLabeledNumber(text, 'Broker Commission');
    const dpAmount = extractLabeledNumber(text, 'DP Amount');
    const totalCommission = extractLabeledNumber(text, 'Total Commission');
    const closeoutAmount = extractLabeledNumber(text, 'Closeout Amount');

    let nameTransferAmount = 0;
    let netReceivableAmount = 0;
    let netReceivableLessCloseout = 0;
    let capitalGainTax = 0;
    let netPayableAmount = 0;
    let netPayableLessCloseout = 0;

    if (type === 'BUY') {
      nameTransferAmount = extractLabeledNumber(text, 'Name Transfer Amount');
      netReceivableAmount = extractLabeledNumber(text, 'Net Receivable Amount');
      netReceivableLessCloseout = extractLabeledNumber(text, 'Net Receivable Less Closeout');
    } else {
      capitalGainTax = extractLabeledNumber(text, 'Capital Gain Tax');
      netPayableAmount = extractLabeledNumber(text, 'Net Payable Amount');
      netPayableLessCloseout = extractLabeledNumber(text, 'Net Payable Less Closeout');
    }

    const transactions: ParsedTransactionRow[] = [];
    for (const rawLine of text.split('\n')) {
      const line = rawLine.trim();
      if (!/^\d{10,}\s+\([A-Z]\)/.test(normalizeLine(line))) continue;

      const parsed =
        type === 'SELL' ? parseSellTransaction(line) : parseBuyTransaction(line);

      if (parsed) {
        transactions.push(parsed);
      } else {
        console.warn('Failed to parse transaction line:', normalizeLine(line));
      }
    }

    const result: ParsedBillFull = {
      type,
      billNumber,
      billDate,
      clearanceDate,
      shareAmount,
      shareQuantity,
      seboCommission,
      nepseCommission,
      sebonRegulatoryFee,
      brokerCommission,
      dpAmount,
      totalCommission,
      closeoutAmount,
      transactions
    };

    if (type === 'BUY') {
      result.nameTransferAmount = nameTransferAmount;
      result.netReceivableAmount = netReceivableAmount;
      result.netReceivableLessCloseout = netReceivableLessCloseout;
    } else {
      result.capitalGainTax = capitalGainTax;
      result.netPayableAmount = netPayableAmount;
      result.netPayableLessCloseout = netPayableLessCloseout;
    }

    return result;
  } finally {
    await parser.destroy();
  }
};
