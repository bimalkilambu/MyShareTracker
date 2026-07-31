import React from 'react';
import type { CompanyDetails } from '../models/types';
import { TrendingUp, TrendingDown, Layers, Activity } from 'lucide-react';
import PriceHistoryChart from './PriceHistoryChart';

interface CompanyDetailContentProps {
  details: CompanyDetails;
}

const CompanyDetailContent: React.FC<CompanyDetailContentProps> = ({ details }) => {
  const { stats, transactions, symbol } = details;
  const isProfitable = stats.netProfitLoss >= 0;
  const currentHoldings = stats.totalBoughtShares - stats.totalSoldShares;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Current Holdings</p>
              <p className="text-xl md:text-2xl font-bold text-gray-900 mt-2">
                {currentHoldings.toLocaleString()} shares
              </p>
            </div>
            <div className="p-3 bg-blue-50 rounded-lg">
              <Layers className="w-5 h-5 md:w-6 md:h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Net Realized P/L</p>
              <p
                className={
                  'text-xl md:text-2xl font-bold mt-2 ' +
                  (isProfitable ? 'text-emerald-600' : 'text-red-600')
                }
              >
                Rs.{' '}
                {stats.netProfitLoss.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
            </div>
            <div className={'p-3 rounded-lg ' + (isProfitable ? 'bg-emerald-50' : 'bg-red-50')}>
              {isProfitable ? (
                <TrendingUp className="w-5 h-5 md:w-6 md:h-6 text-emerald-600" />
              ) : (
                <TrendingDown className="w-5 h-5 md:w-6 md:h-6 text-red-600" />
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Total Bought / Sold</p>
              <p className="text-lg md:text-xl font-bold text-gray-800 mt-2">
                {stats.totalBoughtShares.toLocaleString()} / {stats.totalSoldShares.toLocaleString()}
              </p>
            </div>
            <div className="p-2 bg-gray-50 rounded-lg">
              <Activity className="w-5 h-5 text-gray-500" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 md:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-500">Total Transactions</p>
              <p className="text-lg md:text-xl font-bold text-gray-800 mt-2">
                {stats.totalTransactions}
              </p>
            </div>
            <div className="p-2 bg-gray-50 rounded-lg">
              <Activity className="w-5 h-5 text-gray-500" />
            </div>
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-4">Transaction History</h2>
        {transactions.length === 0 ? (
          <div className="py-8 text-center text-gray-500 border border-dashed border-gray-200 rounded-xl bg-white">
            No transactions for this company yet.
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 md:px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                      Date
                    </th>
                    <th className="px-4 md:px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase">
                      Type
                    </th>
                    <th className="px-4 md:px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase">
                      Quantity
                    </th>
                    <th className="px-4 md:px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase">
                      Rate
                    </th>
                    <th className="px-4 md:px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase">
                      Commission
                    </th>
                    <th className="px-4 md:px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase">
                      Charges
                    </th>
                    <th className="px-4 md:px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase">
                      Net Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {transactions.map((t: any) => {
                    const comm = t.commAmt ?? t.comm_amt ?? t.commission ?? 0;
                    const chg = t.seboComm ?? t.sebo_comm ?? t.charges ?? 0;
                    const dp = t.dpAmt ?? t.dp_amt ?? 0;
                    const bankChg = t.bankCharge ?? t.bank_charge ?? 0;
                    const total = t.total ?? 0;
                    const netAmt = t.type === 'BUY' ? total + dp : total - dp - bankChg;

                    return (
                      <tr key={t.transactionid ?? t.id} className="hover:bg-gray-50">
                        <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap text-sm text-gray-500">
                          {t.date}
                        </td>
                        <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap">
                          <span
                            className={
                              'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ' +
                              (t.type === 'BUY'
                                ? 'bg-blue-50 text-blue-700 border border-blue-100'
                                : 'bg-purple-50 text-purple-700 border border-purple-100')
                            }
                          >
                            {t.type}
                          </span>
                        </td>
                        <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap text-right text-sm text-gray-900 font-medium">
                          {t.quantity.toLocaleString()}
                        </td>
                        <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap text-right text-sm text-gray-600">
                          Rs. {t.rate.toLocaleString()}
                        </td>
                        <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap text-right text-sm text-gray-500">
                          Rs. {comm.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap text-right text-sm text-gray-500">
                          Rs. {chg.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-4 md:px-6 py-3 md:py-4 whitespace-nowrap text-right text-sm font-bold text-gray-900">
                          Rs.{' '}
                          {netAmt.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <PriceHistoryChart symbol={symbol} />
    </div>
  );
};

export default CompanyDetailContent;
