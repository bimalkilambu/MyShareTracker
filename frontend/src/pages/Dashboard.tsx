import React, { useEffect, useState } from 'react';
import { getDashboardMetrics, getBills } from '../services/api';
import type { DashboardMetrics, Bill } from '../models/types';
import { Wallet, TrendingUp, TrendingDown, ArrowRightLeft, Receipt } from 'lucide-react';

const Dashboard: React.FC = () => {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recentBills, setRecentBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [data, bills] = await Promise.all([getDashboardMetrics(), getBills()]);
        setMetrics(data);
        setRecentBills(bills.slice(0, 10));
      } catch (error) {
        console.error("Failed to fetch dashboard data", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="p-8">Loading dashboard...</div>;
  if (!metrics || typeof metrics !== 'object') {
    return <div className="p-8 text-red-500">Failed to load data.</div>;
  }

  const investedAmount = Number(metrics.investedAmount) || 0;
  const netBalanceStatus = Number(metrics.netBalanceStatus) || 0;
  const totalSpent = Number(metrics.totalSpent) || 0;
  const totalEarned = Number(metrics.totalEarned) || 0;
  const isProfitable = netBalanceStatus >= 0;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Financial Overview</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Invested Amount Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Invested Amount</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">Rs. {investedAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            </div>
            <div className="p-3 bg-blue-50 rounded-lg">
              <Wallet className="w-6 h-6 text-blue-600" />
            </div>
          </div>
          <div className="mt-4 text-sm text-gray-600">Total cash tied up in current holdings</div>
        </div>

        {/* Net Balance Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Net Realized Balance</p>
              <p className={"text-2xl font-bold mt-2 " + (isProfitable ? "text-emerald-600" : "text-red-600")}>
                Rs. {netBalanceStatus.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            <div className={"p-3 rounded-lg " + (isProfitable ? "bg-emerald-50" : "bg-red-50")}>
              {isProfitable ? (
                <TrendingUp className="w-6 h-6 text-emerald-600" />
              ) : (
                <TrendingDown className="w-6 h-6 text-red-600" />
              )}
            </div>
          </div>
          <div className="mt-4 text-sm text-gray-600">Total earned vs total spent overall</div>
        </div>

        {/* Total Spent */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Total Lifetime Spent</p>
              <p className="text-xl font-bold text-gray-800 mt-2">Rs. {totalSpent.toLocaleString()}</p>
            </div>
            <div className="p-2 bg-gray-50 rounded-lg">
              <ArrowRightLeft className="w-5 h-5 text-gray-500" />
            </div>
          </div>
        </div>

        {/* Total Earned */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Total Lifetime Earned</p>
              <p className="text-xl font-bold text-gray-800 mt-2">Rs. {totalEarned.toLocaleString()}</p>
            </div>
            <div className="p-2 bg-gray-50 rounded-lg">
              <ArrowRightLeft className="w-5 h-5 text-gray-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Recent Bills */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 flex items-center">
          <Receipt className="w-5 h-5 mr-2 text-emerald-600" />
          <h2 className="text-lg font-bold text-gray-900">Recent Bills</h2>
        </div>
        {recentBills.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No bills recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Bill No</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Type</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Quantity</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Net Amount</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {recentBills.map((bill) => {
                  const netAmount = bill.type === 'BUY'
                    ? (bill.net_receivable_amount || 0)
                    : (Number(bill.net_payable_amount || 0) - Number(bill.bank_charge || 0));
                  return (
                    <tr key={bill.billid} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{bill.bill_date}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{bill.bill_number}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={"inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold " + (bill.type === 'BUY' ? 'bg-blue-50 text-blue-700 border border-blue-100' : 'bg-purple-50 text-purple-700 border border-purple-100')}>
                          {bill.type}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-gray-900">{(bill.share_quantity || 0).toLocaleString()}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-bold text-gray-900">
                        Rs. {netAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
