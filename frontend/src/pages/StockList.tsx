import React, { useCallback, useEffect, useState } from 'react';
import { getPortfolio, syncLivePrices } from '../services/api';
import type { PortfolioItem } from '../models/types';
import { Link } from 'react-router-dom';
import { RefreshCw, Loader2 } from 'lucide-react';
import Toast from '../components/Toast';

const formatRs = (value: number) =>
  `Rs. ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const plPercent = (item: PortfolioItem): number | null => {
  const ltp = Number(item.lastTradedPrice);
  const avg = Number(item.averageBuyPrice);
  if (!Number.isFinite(ltp) || !Number.isFinite(avg) || avg <= 0) return null;
  return ((ltp - avg) / avg) * 100;
};

const StockList: React.FC = () => {
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const clearToast = useCallback(() => setToast(null), []);

  const fetchPortfolio = async () => {
    try {
      const data = await getPortfolio();
      setPortfolio(data);
    } catch (error) {
      console.error('Failed to fetch portfolio', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchPortfolio();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    setToast(null);
    try {
      await syncLivePrices();
      await fetchPortfolio();
      setToast({
        type: 'success',
        text: `Live prices updated.`,
      });
    } catch (error: any) {
      const errMsg =
        error.response?.data?.detail || error.response?.data?.error || 'Failed to sync live prices';
      setToast({ type: 'error', text: String(errMsg) });
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <Toast message={toast.text} type={toast.type} onClose={clearToast} />
      )}

      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-bold text-gray-900">My Stocklist</h1>
        <button
          type="button"
          onClick={handleSync}
          disabled={syncing}
          className="inline-flex items-center justify-center p-1.5 rounded-md text-gray-500 hover:text-emerald-600 hover:bg-emerald-50 disabled:opacity-50"
          title="Sync last traded prices from NEPSE"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Symbol
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Total Qty
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Avg Buy Price
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                LTP
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Profit/Loss (%)
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Total Invested
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {portfolio.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-8 text-center text-gray-500">
                  No active holdings found. Start by adding a BUY transaction.
                </td>
              </tr>
            ) : (
              portfolio.map((item) => {
                const pct = plPercent(item);
                const ltp = Number(item.lastTradedPrice);
                return (
                  <tr key={item.symbol} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-sm font-medium bg-blue-100 text-blue-800">
                        {item.symbol}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-left text-sm text-gray-900">
                      {item.totalQuantity.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-left text-sm text-gray-900">
                      {formatRs(item.averageBuyPrice || 0)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-left text-sm text-gray-900">
                      {Number.isFinite(ltp) ? formatRs(ltp) : '—'}
                    </td>
                    <td
                      className={`px-6 py-4 whitespace-nowrap text-left text-sm font-medium tabular-nums ${
                        pct == null
                          ? 'text-gray-400'
                          : pct >= 0
                            ? 'text-emerald-600'
                            : 'text-red-600'
                      }`}
                    >
                      {pct == null
                        ? '—'
                        : `${pct >= 0 ? '+' : ''}${pct.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}%`}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-left text-sm font-medium text-gray-900">
                      {formatRs(item.totalQuantity * (item.averageBuyPrice || 0))}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-left text-sm font-medium">
                      <Link
                        to={`/company/${encodeURIComponent(item.symbol)}`}
                        className="text-emerald-600 hover:text-emerald-900"
                      >
                        View Details &rarr;
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default StockList;
