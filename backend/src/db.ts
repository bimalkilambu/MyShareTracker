import Database from 'better-sqlite3';
import type { Database as DatabaseType } from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const dbPath = process.env.DB_PATH || path.resolve(__dirname, '../../portfolio.db');
const db: DatabaseType = new Database(dbPath);
console.log(`Connected to DB: ${dbPath}`);

// Enable foreign key constraints
db.exec('PRAGMA foreign_keys = ON;');

const applySchema = () => {
  const schemaPath = path.resolve(__dirname, './db/schema.sql');
  if (!fs.existsSync(schemaPath)) {
    console.error(`Schema file not found at ${schemaPath}`);
    return;
  }
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schemaSql);
  console.log('DB Schema created successfully.');
};

const resetBillTables = () => {
  console.log('DB Migration: resetting bill tables to line-item PurchaseBills/SalesBills schema.');
  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec('DROP TABLE IF EXISTS transactions;');
  db.exec('DROP TABLE IF EXISTS Transactions;');
  db.exec('DROP TABLE IF EXISTS purchase_bills;');
  db.exec('DROP TABLE IF EXISTS PurchaseBills;');
  db.exec('DROP TABLE IF EXISTS sales_bills;');
  db.exec('DROP TABLE IF EXISTS SalesBills;');
  db.exec('DROP TABLE IF EXISTS bills;');
  db.exec('DROP TABLE IF EXISTS Bills;');
  db.exec('PRAGMA foreign_keys = ON;');
  applySchema();
};

try {
  const billsTableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='Bills'").get();
  if (!billsTableCheck) {
    console.log("DB Init: 'Bills' table not found. Creating schema.");
    db.exec('DROP TABLE IF EXISTS companies;');
    db.exec('DROP TABLE IF EXISTS Companies;');
    resetBillTables();
  } else {
    // Detect old PurchaseBills design (1:1 summary row with name_transfer_amount)
    const purchaseCols = db.prepare("PRAGMA table_info(PurchaseBills)").all() as { name: string }[];
    const hasOldPurchaseSummary = purchaseCols.some((c) => c.name === 'name_transfer_amount');
    const hasLineItemNtAmt = purchaseCols.some((c) => c.name === 'nt_amt');
    const billsCols = db.prepare("PRAGMA table_info(Bills)").all() as { name: string }[];
    const billsHasSummary = billsCols.some((c) => c.name === 'net_receivable_amount');
    const billsHasIpo = billsCols.some((c) => c.name === 'is_ipo');
    const billsHasBankCharge = billsCols.some((c) => c.name === 'bank_charge');
    const purchaseHasDp = purchaseCols.some((c) => c.name === 'dp_amt');
    const purchaseHasOtherComm = purchaseCols.some((c) => c.name === 'other_comm');
    const salesCols = db.prepare("PRAGMA table_info(SalesBills)").all() as { name: string }[];
    const salesHasDp = salesCols.some((c) => c.name === 'dp_amt');
    const salesHasOtherComm = salesCols.some((c) => c.name === 'other_comm');

    if (hasOldPurchaseSummary || !hasLineItemNtAmt || !billsHasSummary || !billsHasIpo
        || !billsHasBankCharge || !purchaseHasDp || !salesHasDp
        // Drop the removed other_comm column if it still exists
        || purchaseHasOtherComm || salesHasOtherComm) {
      // Keep Companies; rebuild bill-related tables only
      resetBillTables();
    } else {
      // Non-destructive add of per-row bank charge on SalesBills (preserves data)
      const salesColsAfter = db.prepare("PRAGMA table_info(SalesBills)").all() as { name: string }[];
      if (!salesColsAfter.some((c) => c.name === 'bank_charge')) {
        console.log('DB Migration: adding bank_charge column to SalesBills.');
        db.exec('ALTER TABLE SalesBills ADD COLUMN bank_charge REAL DEFAULT 0.0;');
      }
    }
  }
} catch (err) {
  console.error('Failed to initialize database:', err);
}

// Load and parse queries.sql
const queriesPath = path.resolve(__dirname, './db/queries.sql');
const queries: Record<string, string> = {};

if (fs.existsSync(queriesPath)) {
  const queriesFile = fs.readFileSync(queriesPath, 'utf-8');
  const blocks = queriesFile.split('-- name: ');
  for (const block of blocks) {
    if (!block.trim()) continue;
    const lines = block.split('\n');
    const name = lines[0].trim();
    const sql = lines.slice(1).join('\n').trim();
    queries[name] = sql;
  }
} else {
  console.error(`Queries file not found at ${queriesPath}`);
}

export { db, queries };
export default db;
