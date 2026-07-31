-- Create Companies table (sector is via CompanyPerSector)
CREATE TABLE IF NOT EXISTS Companies (
  companyid INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  ShowInSlideShow INTEGER NOT NULL DEFAULT 1,
  TradingStartDate TEXT,
  LastTradedPrice REAL DEFAULT 0.0,
  isStarred INTEGER NOT NULL DEFAULT 0
);

-- Create Sectors table
CREATE TABLE IF NOT EXISTS Sectors (
  sectorid INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  sortorder INTEGER NOT NULL DEFAULT 0
);

-- Many-to-many: company ↔ sector
CREATE TABLE IF NOT EXISTS CompanyPerSector (
  companypersectorid INTEGER PRIMARY KEY AUTOINCREMENT,
  companyid INTEGER NOT NULL,
  sectorid INTEGER NOT NULL,
  FOREIGN KEY (companyid) REFERENCES Companies(companyid) ON DELETE CASCADE,
  FOREIGN KEY (sectorid) REFERENCES Sectors(sectorid) ON DELETE CASCADE,
  UNIQUE (companyid, sectorid)
);

-- Create Bills table (header + bill-level summary fields)
CREATE TABLE IF NOT EXISTS Bills (
  billid INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK(type IN ('BUY', 'SELL')),
  bill_number TEXT UNIQUE NOT NULL,
  bill_date TEXT NOT NULL,
  clearance_date TEXT,
  share_amount REAL NOT NULL,
  share_quantity INTEGER NOT NULL,
  sebo_commission REAL DEFAULT 0.0,
  nepse_commission REAL DEFAULT 0.0,
  sebon_regulatory_fee REAL DEFAULT 0.0,
  broker_commission REAL DEFAULT 0.0,
  dp_amount REAL DEFAULT 0.0,
  total_commission REAL DEFAULT 0.0,
  closeout_amount REAL DEFAULT 0.0,
  bank_charge REAL DEFAULT 0.0,
  is_ipo INTEGER NOT NULL DEFAULT 0,
  -- BUY summary
  name_transfer_amount REAL DEFAULT 0.0,
  net_receivable_amount REAL DEFAULT 0.0,
  net_receivable_less_closeout REAL DEFAULT 0.0,
  -- SELL summary
  capital_gain_tax REAL DEFAULT 0.0,
  net_payable_amount REAL DEFAULT 0.0,
  net_payable_less_closeout REAL DEFAULT 0.0
);

-- Purchase line items (one row per BUY transaction)
CREATE TABLE IF NOT EXISTS PurchaseBills (
  purchasebillid INTEGER PRIMARY KEY AUTOINCREMENT,
  billid INTEGER NOT NULL,
  companyid INTEGER NOT NULL,
  transaction_no TEXT,
  quantity INTEGER NOT NULL,
  rate REAL NOT NULL,
  amount REAL NOT NULL,
  comm_amt REAL DEFAULT 0.0,
  nt_amt REAL DEFAULT 0.0,
  sebo_comm REAL DEFAULT 0.0,
  dp_amt REAL DEFAULT 0.0,
  eff_rate REAL NOT NULL,
  total REAL NOT NULL,
  co_qty INTEGER DEFAULT 0,
  co_amt REAL DEFAULT 0.0,
  FOREIGN KEY (billid) REFERENCES Bills(billid) ON DELETE CASCADE,
  FOREIGN KEY (companyid) REFERENCES Companies(companyid)
);

-- Sales line items (one row per SELL transaction)
CREATE TABLE IF NOT EXISTS SalesBills (
  salesbillid INTEGER PRIMARY KEY AUTOINCREMENT,
  billid INTEGER NOT NULL,
  companyid INTEGER NOT NULL,
  transaction_no TEXT,
  quantity INTEGER NOT NULL,
  rate REAL NOT NULL,
  amount REAL NOT NULL,
  comm_amt REAL DEFAULT 0.0,
  cgt REAL DEFAULT 0.0,
  sebo_comm REAL DEFAULT 0.0,
  dp_amt REAL DEFAULT 0.0,
  bank_charge REAL DEFAULT 0.0,
  eff_rate REAL NOT NULL,
  total REAL NOT NULL,
  co_qty INTEGER DEFAULT 0,
  co_amt REAL DEFAULT 0.0,
  payout TEXT,
  FOREIGN KEY (billid) REFERENCES Bills(billid) ON DELETE CASCADE,
  FOREIGN KEY (companyid) REFERENCES Companies(companyid)
);
