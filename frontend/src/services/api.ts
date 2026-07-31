import axios from 'axios';
import type { PortfolioItem, DashboardMetrics, CompanyDetails, Company, Bill, ParsedBillFull, PriceHistoryPoint } from '../models/types';

// const API_URL = 'http://localhost:5001/api';
const API_URL = 'http://api.mysharetracker.com/api';
// const NEPSE_API_URL = 'http://localhost:5130/api';
const NEPSE_API_URL = 'http://api-nepse.mysharetracker.com/api';

// --- BILLS API ENDPOINTS ---

export const getBills = async (): Promise<Bill[]> => {
  const response = await axios.get(`${API_URL}/bills`);
  return response.data;
};

export const getBillDetails = async (billid: number): Promise<Bill> => {
  const response = await axios.get(`${API_URL}/bills/${billid}`);
  return response.data;
};

export const addBill = async (bill: Bill): Promise<{ success: boolean; billid: number }> => {
  const response = await axios.post(`${API_URL}/bills`, bill);
  return response.data;
};

export const updateBill = async (billid: number, bill: Bill): Promise<{ success: boolean; billid: number }> => {
  const response = await axios.put(`${API_URL}/bills/${billid}`, bill);
  return response.data;
};

export const deleteBill = async (billid: number): Promise<{ success: boolean }> => {
  const response = await axios.delete(`${API_URL}/bills/${billid}`);
  return response.data;
};

// --- PORTFOLIO & DASHBOARD ENDPOINTS ---

export const getPortfolio = async (): Promise<PortfolioItem[]> => {
  const response = await axios.get(`${API_URL}/portfolio`);
  const data = response.data;
  return Array.isArray(data) ? data : (data?.data ?? []);
};

export const getDashboardMetrics = async (): Promise<DashboardMetrics> => {
  const response = await axios.get(`${API_URL}/dashboard`);
  const data = response.data;
  return {
    investedAmount: Number(data?.investedAmount) || 0,
    netBalanceStatus: Number(data?.netBalanceStatus) || 0,
    totalSpent: Number(data?.totalSpent) || 0,
    totalEarned: Number(data?.totalEarned) || 0
  };
};

export const getCompanyDetails = async (symbol: string): Promise<CompanyDetails> => {
  const response = await axios.get(`${API_URL}/company/${encodeURIComponent(symbol)}`);
  return response.data;
};

// --- COMPANIES ENDPOINTS ---

export const getCompanies = async (): Promise<Company[]> => {
  const response = await axios.get(`${API_URL}/companies`);
  return response.data;
};

export const addCompany = async (company: {
  symbol: string;
  name: string;
  sector: string;
  showInSlideShow?: boolean;
  tradingStartDate?: string | null;
  isStarred?: boolean;
}): Promise<Company> => {
  const response = await axios.post(`${API_URL}/companies`, company);
  return response.data;
};

export const updateCompany = async (
  symbol: string,
  data: {
    name: string;
    sector: string;
    showInSlideShow?: boolean;
    tradingStartDate?: string | null;
    isStarred?: boolean;
  }
): Promise<Company> => {
  const response = await axios.put(
    `${API_URL}/companies/${encodeURIComponent(symbol)}`,
    data
  );
  return response.data;
};

export const deleteCompany = async (symbol: string): Promise<{ success: boolean }> => {
  const response = await axios.delete(
    `${API_URL}/companies/${encodeURIComponent(symbol)}`
  );
  return response.data;
};

export const getSectors = async (): Promise<string[]> => {
  const response = await axios.get(`${API_URL}/sectors`);
  return response.data;
};

// --- NEPSE PRICE HISTORY ---

export const getCompanyHistory = async (
  symbol: string,
  startDate: string,
  endDate: string
): Promise<PriceHistoryPoint[]> => {
  const response = await axios.get(`${NEPSE_API_URL}/history`, {
    params: {
      symbol,
      start_date: startDate,
      end_date: endDate,
    },
  });
  const data = response.data;
  return Array.isArray(data) ? data : [];
};

export const syncCompanies = async (): Promise<Record<string, unknown>> => {
  const response = await axios.post(`${NEPSE_API_URL}/syncCompanies`);
  return response.data;
};

export const syncLivePrices = async (): Promise<{ updated: number; skipped: number }> => {
  const response = await axios.post(`${NEPSE_API_URL}/syncLivePrices`);
  return response.data;
};

export const fetchTradingStartDate = async (
  symbol: string
): Promise<{ symbol: string; tradingStartDate: string | null }> => {
  const response = await axios.get(`${NEPSE_API_URL}/tradingStartDate`, {
    params: { symbol },
  });
  return response.data;
};

// --- PDF PARSING ENDPOINT ---

export const parsePdfBill = async (file: File): Promise<ParsedBillFull> => {
  const formData = new FormData();
  formData.append('bill', file);
  const response = await axios.post(`${API_URL}/transactions/parse-pdf`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
};
