-- name: getBills
SELECT * FROM Bills
ORDER BY bill_date DESC, billid DESC;

-- name: getBillById
SELECT * FROM Bills WHERE billid = ?;

-- name: getBillTransactions
SELECT
  pb.purchasebillid as lineid,
  pb.billid,
  pb.companyid,
  pb.transaction_no as transactionNo,
  pb.quantity,
  pb.rate,
  pb.amount,
  pb.comm_amt as commAmt,
  pb.nt_amt as ntAmt,
  pb.sebo_comm as seboComm,
  pb.dp_amt as dpAmt,
  NULL as bankCharge,
  pb.eff_rate as effRate,
  pb.total,
  pb.co_qty as coQty,
  pb.co_amt as coAmt,
  NULL as cgt,
  NULL as payout,
  NULL as basePrice,
  c.symbol,
  c.name as companyName
FROM PurchaseBills pb
JOIN Companies c ON pb.companyid = c.companyid
WHERE pb.billid = ?
UNION ALL
SELECT
  sb.salesbillid as lineid,
  sb.billid,
  sb.companyid,
  sb.transaction_no as transactionNo,
  sb.quantity,
  sb.rate,
  sb.amount,
  sb.comm_amt as commAmt,
  NULL as ntAmt,
  sb.sebo_comm as seboComm,
  sb.dp_amt as dpAmt,
  sb.bank_charge as bankCharge,
  sb.eff_rate as effRate,
  sb.total,
  sb.co_qty as coQty,
  sb.co_amt as coAmt,
  sb.cgt as cgt,
  sb.payout as payout,
  NULL as basePrice,
  c.symbol,
  c.name as companyName
FROM SalesBills sb
JOIN Companies c ON sb.companyid = c.companyid
WHERE sb.billid = ?;

-- name: insertBill
INSERT INTO Bills (
  type, bill_number, bill_date, clearance_date, share_amount, share_quantity,
  sebo_commission, nepse_commission, sebon_regulatory_fee, broker_commission,
  dp_amount, total_commission, closeout_amount, bank_charge, is_ipo,
  name_transfer_amount, net_receivable_amount, net_receivable_less_closeout,
  capital_gain_tax, net_payable_amount, net_payable_less_closeout
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);

-- name: insertPurchaseBill
INSERT INTO PurchaseBills (
  billid, companyid, transaction_no, quantity, rate, amount,
  comm_amt, nt_amt, sebo_comm, dp_amt, eff_rate, total, co_qty, co_amt
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);

-- name: insertSalesBill
INSERT INTO SalesBills (
  billid, companyid, transaction_no, quantity, rate, amount,
  comm_amt, cgt, sebo_comm, dp_amt, bank_charge, eff_rate, total, co_qty, co_amt, payout
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);

-- name: updateBill
UPDATE Bills SET
  type = ?, bill_number = ?, bill_date = ?, clearance_date = ?, share_amount = ?, share_quantity = ?,
  sebo_commission = ?, nepse_commission = ?, sebon_regulatory_fee = ?, broker_commission = ?,
  dp_amount = ?, total_commission = ?, closeout_amount = ?, bank_charge = ?, is_ipo = ?,
  name_transfer_amount = ?, net_receivable_amount = ?, net_receivable_less_closeout = ?,
  capital_gain_tax = ?, net_payable_amount = ?, net_payable_less_closeout = ?
WHERE billid = ?;

-- name: deletePurchaseBillsByBill
DELETE FROM PurchaseBills WHERE billid = ?;

-- name: deleteSalesBillsByBill
DELETE FROM SalesBills WHERE billid = ?;

-- name: deleteBill
DELETE FROM Bills WHERE billid = ?;

-- name: getPortfolio
SELECT
  c.symbol,
  SUM(qty) as totalQuantity,
  SUM(CASE WHEN side = 'BUY' THEN (total + dp) ELSE 0 END) /
    NULLIF(SUM(CASE WHEN side = 'BUY' THEN qty ELSE 0 END), 0) as averageBuyPrice,
  c.LastTradedPrice as lastTradedPrice
FROM (
  SELECT pb.companyid, pb.quantity as qty, pb.total, pb.dp_amt as dp, 'BUY' as side
  FROM PurchaseBills pb
  UNION ALL
  SELECT sb.companyid, -sb.quantity as qty, sb.total, sb.dp_amt as dp, 'SELL' as side
  FROM SalesBills sb
) x
JOIN Companies c ON x.companyid = c.companyid
GROUP BY c.symbol, c.LastTradedPrice
HAVING totalQuantity > 0;

-- name: getDashboardSpent
SELECT SUM(net_receivable_amount) as totalSpent FROM Bills WHERE type = 'BUY';

-- name: getDashboardEarned
SELECT SUM(net_payable_amount - bank_charge) as totalEarned FROM Bills WHERE type = 'SELL';

-- name: getCompanyTransactions
SELECT * FROM (
  SELECT
    pb.purchasebillid as transactionid,
    pb.transaction_no as transactionNo,
    pb.quantity,
    pb.rate,
    pb.amount,
    pb.comm_amt as commAmt,
    pb.sebo_comm as seboComm,
    pb.dp_amt as dpAmt,
    NULL as bankCharge,
    pb.eff_rate as effRate,
    pb.total,
    pb.nt_amt as ntAmt,
    NULL as cgt,
    NULL as payout,
    c.symbol,
    b.type,
    b.bill_date as date
  FROM PurchaseBills pb
  JOIN Bills b ON pb.billid = b.billid
  JOIN Companies c ON pb.companyid = c.companyid
  WHERE c.symbol = ?
  UNION ALL
  SELECT
    sb.salesbillid as transactionid,
    sb.transaction_no as transactionNo,
    sb.quantity,
    sb.rate,
    sb.amount,
    sb.comm_amt as commAmt,
    sb.sebo_comm as seboComm,
    sb.dp_amt as dpAmt,
    sb.bank_charge as bankCharge,
    sb.eff_rate as effRate,
    sb.total,
    NULL as ntAmt,
    sb.cgt as cgt,
    sb.payout as payout,
    c.symbol,
    b.type,
    b.bill_date as date
  FROM SalesBills sb
  JOIN Bills b ON sb.billid = b.billid
  JOIN Companies c ON sb.companyid = c.companyid
  WHERE c.symbol = ?
) ORDER BY date DESC;

-- name: getCompanyStats
SELECT
  SUM(CASE WHEN side = 'BUY' THEN qty ELSE 0 END) as totalBoughtShares,
  SUM(CASE WHEN side = 'SELL' THEN qty ELSE 0 END) as totalSoldShares,
  COUNT(*) as totalTransactions,
  SUM(CASE WHEN side = 'SELL' THEN (total - dp - bank) ELSE 0 END) -
  (
    SUM(CASE WHEN side = 'SELL' THEN qty ELSE 0 END) *
    (
      SUM(CASE WHEN side = 'BUY' THEN (total + dp) ELSE 0 END) /
      NULLIF(SUM(CASE WHEN side = 'BUY' THEN qty ELSE 0 END), 0)
    )
  ) as netProfitLoss
FROM (
  SELECT pb.quantity as qty, pb.total, pb.dp_amt as dp, 0 as bank, 'BUY' as side, c.symbol
  FROM PurchaseBills pb
  JOIN Companies c ON pb.companyid = c.companyid
  UNION ALL
  SELECT sb.quantity as qty, sb.total, sb.dp_amt as dp, sb.bank_charge as bank, 'SELL' as side, c.symbol
  FROM SalesBills sb
  JOIN Companies c ON sb.companyid = c.companyid
) x
WHERE x.symbol = ?;

-- name: insertCompany
INSERT INTO Companies (symbol, name, ShowInSlideShow, TradingStartDate) VALUES (?, ?, ?, ?);

-- name: updateCompany
UPDATE Companies SET name = ?, ShowInSlideShow = ?, TradingStartDate = ?, isStarred = ? WHERE symbol = ?;

-- name: deleteCompany
DELETE FROM Companies WHERE symbol = ?;

-- name: insertSector
INSERT OR IGNORE INTO Sectors (name) VALUES (?);

-- name: getSectorByName
SELECT sectorid, name FROM Sectors WHERE name = ?;

-- name: insertCompanyPerSector
INSERT OR IGNORE INTO CompanyPerSector (companyid, sectorid) VALUES (?, ?);

-- name: deleteCompanyPerSectorByCompany
DELETE FROM CompanyPerSector WHERE companyid = ?;

-- name: countCompanyTransactions
SELECT (
  (SELECT COUNT(*) FROM PurchaseBills pb JOIN Companies c ON pb.companyid = c.companyid WHERE c.symbol = ?)
  +
  (SELECT COUNT(*) FROM SalesBills sb JOIN Companies c ON sb.companyid = c.companyid WHERE c.symbol = ?)
) as count;

-- name: getCompanies
SELECT
  c.companyid,
  c.symbol,
  c.name,
  COALESCE(c.ShowInSlideShow, 1) as showInSlideShow,
  c.TradingStartDate as tradingStartDate,
  c.LastTradedPrice as lastTradedPrice,
  COALESCE(c.isStarred, 0) as isStarred,
  COALESCE((
    SELECT s.name
    FROM CompanyPerSector cps
    JOIN Sectors s ON s.sectorid = cps.sectorid
    WHERE cps.companyid = c.companyid
    LIMIT 1
  ), 'Others') as sector,
  COALESCE((
    SELECT s.sortorder
    FROM CompanyPerSector cps
    JOIN Sectors s ON s.sectorid = cps.sectorid
    WHERE cps.companyid = c.companyid
    LIMIT 1
  ), 999) as sectorSortOrder
FROM Companies c
ORDER BY sectorSortOrder ASC, sector ASC, c.name ASC;

-- name: getCompanyBySymbol
SELECT
  c.companyid,
  c.symbol,
  c.name,
  COALESCE(c.ShowInSlideShow, 1) as showInSlideShow,
  c.TradingStartDate as tradingStartDate,
  c.LastTradedPrice as lastTradedPrice,
  COALESCE(c.isStarred, 0) as isStarred,
  COALESCE((
    SELECT s.name
    FROM CompanyPerSector cps
    JOIN Sectors s ON s.sectorid = cps.sectorid
    WHERE cps.companyid = c.companyid
    LIMIT 1
  ), 'Others') as sector
FROM Companies c
WHERE c.symbol = ?;

-- name: getSectors
SELECT name as sector FROM Sectors ORDER BY sortorder ASC, name ASC;
