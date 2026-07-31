export interface Company {
  symbol: string;
  name: string;
  sector: string;
  showInSlideShow?: boolean;
  tradingStartDate?: string | null;
  lastTradedPrice?: number | null;
  isStarred?: boolean;
}

export interface Transaction {
  transactionid?: number;
  billid?: number;
  companyid?: number;
  symbol: string;
  companyName?: string;
  transactionNo?: string;
  quantity: number;
  rate: number;
  amount: number;
  commRate?: number;
  commAmt?: number;
  seboComm?: number;
  effRate: number;
  total: number;
  coQty?: number;
  coAmt?: number;
  
  // Buy specific
  ntAmt?: number;
  dpAmt?: number;
  
  // Sell specific
  basePrice?: number;
  cgt?: number;
  bankCharge?: number;
  payout?: string;
}

export interface Bill {
  billid?: number;
  type: 'BUY' | 'SELL';
  bill_number: string;
  bill_date: string;
  clearance_date?: string;
  share_amount: number;
  share_quantity: number;
  sebo_commission?: number;
  nepse_commission?: number;
  sebon_regulatory_fee?: number;
  broker_commission?: number;
  dp_amount?: number;
  total_commission?: number;
  closeout_amount?: number;
  bank_charge?: number;

  is_ipo?: boolean;

  // Buy specific details
  name_transfer_amount?: number;
  net_receivable_amount?: number;
  net_receivable_less_closeout?: number;

  // Sell specific details
  capital_gain_tax?: number;
  net_payable_amount?: number;
  net_payable_less_closeout?: number;

  transactions?: Transaction[];
}

export interface PortfolioItem {
  symbol: string;
  totalQuantity: number;
  averageBuyPrice: number;
  lastTradedPrice?: number | null;
}

export interface DashboardMetrics {
  investedAmount: number;
  netBalanceStatus: number;
  totalSpent: number;
  totalEarned: number;
}

export interface CompanyStats {
  totalBoughtShares: number;
  totalSoldShares: number;
  totalTransactions: number;
  netProfitLoss: number;
}

export interface CompanyDetails {
  symbol: string;
  name: string;
  sector: string;
  showInSlideShow?: boolean;
  tradingStartDate?: string | null;
  lastTradedPrice?: number | null;
  isStarred?: boolean;
  stats: CompanyStats;
  transactions: Transaction[];
}

export interface PriceHistoryPoint {
  businessDate: string;
  totalTrades: number;
  totalTradedQuantity: number;
  totalTradedValue: number;
  highPrice: number;
  lowPrice: number;
  closePrice: number;
}

// PDF Parser structures

export interface ParsedTransactionPreview {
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
  isExistingCompany?: boolean;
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

  transactions: ParsedTransactionPreview[];
}
