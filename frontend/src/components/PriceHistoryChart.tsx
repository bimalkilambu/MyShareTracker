import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { getCompanyHistory } from '../services/api';
import type { PriceHistoryPoint } from '../models/types';

type PresetDays = 30 | 60 | 90 | 180 | 365 | null;

const toDateInput = (d: Date) => d.toISOString().slice(0, 10);

const daysAgo = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toDateInput(d);
};

const PriceHistoryTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as PriceHistoryPoint;
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-md px-3 py-2 text-xs space-y-1">
      <p className="font-semibold text-gray-900">{label}</p>
      <p className="text-emerald-700">
        Close: Rs. {Number(point.closePrice).toLocaleString(undefined, { minimumFractionDigits: 2 })}
      </p>
      <p className="text-gray-600">
        High: Rs. {Number(point.highPrice).toLocaleString(undefined, { minimumFractionDigits: 2 })}
      </p>
      <p className="text-gray-600">
        Low: Rs. {Number(point.lowPrice).toLocaleString(undefined, { minimumFractionDigits: 2 })}
      </p>
      <p className="text-gray-600">Trades: {Number(point.totalTrades).toLocaleString()}</p>
      <p className="text-gray-600">Volume: {Number(point.totalTradedQuantity).toLocaleString()}</p>
    </div>
  );
};

interface PriceHistoryChartProps {
  symbol: string;
  title?: React.ReactNode;
  initialFromDate?: string;
  initialToDate?: string;
  onRangeChange?: (startDate: string, endDate: string) => void;
  onHistoryReady?: (symbol: string) => void;
}

const PriceHistoryChart: React.FC<PriceHistoryChartProps> = ({
  symbol,
  title = 'Price History',
  initialFromDate,
  initialToDate,
  onRangeChange,
  onHistoryReady,
}) => {
  const [history, setHistory] = useState<PriceHistoryPoint[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [preset, setPreset] = useState<PresetDays>(90);
  const [fromDate, setFromDate] = useState(() => initialFromDate || daysAgo(90));
  const [toDate, setToDate] = useState(() => initialToDate || toDateInput(new Date()));

  const onRangeChangeRef = useRef(onRangeChange);
  const onHistoryReadyRef = useRef(onHistoryReady);
  onRangeChangeRef.current = onRangeChange;
  onHistoryReadyRef.current = onHistoryReady;

  const fromDateRef = useRef(fromDate);
  const toDateRef = useRef(toDate);
  fromDateRef.current = fromDate;
  toDateRef.current = toDate;

  const fetchHistory = useCallback(
    async (start: string, end: string, forSymbol: string) => {
      if (!forSymbol) return;
      setHistoryLoading(true);
      setHistoryError(null);
      try {
        const data = await getCompanyHistory(forSymbol, start, end);
        setHistory(Array.isArray(data) ? data : []);
        onHistoryReadyRef.current?.(forSymbol);
      } catch (error: any) {
        console.error('Failed to fetch price history', error);
        setHistory([]);
        setHistoryError(error.response?.data?.detail || 'Failed to load price history');
        // Still signal ready so slideshow can proceed past a failed company
        onHistoryReadyRef.current?.(forSymbol);
      } finally {
        setHistoryLoading(false);
      }
    },
    []
  );

  // Keep parent in sync with current range
  useEffect(() => {
    onRangeChangeRef.current?.(fromDate, toDate);
  }, [fromDate, toDate]);

  // On symbol change, refetch with the current date range (do not reset presets)
  useEffect(() => {
    if (!symbol) return;
    fetchHistory(fromDateRef.current, toDateRef.current, symbol);
  }, [symbol, fetchHistory]);

  const chartData = useMemo(
    () =>
      [...history].sort((a, b) =>
        String(a.businessDate).localeCompare(String(b.businessDate))
      ),
    [history]
  );

  const applyPreset = (days: 30 | 60 | 90 | 180 | 365) => {
    const end = toDateInput(new Date());
    const start = daysAgo(days);
    setPreset(days);
    setFromDate(start);
    setToDate(end);
    fetchHistory(start, end, symbol);
  };

  const applyCustomRange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromDate || !toDate) return;
    if (fromDate > toDate) {
      setHistoryError('From date must be on or before To date');
      return;
    }
    setPreset(null);
    fetchHistory(fromDate, toDate, symbol);
  };

  const presetBtnClass = (days: 30 | 60 | 90 | 180 | 365) =>
    `px-3 py-1.5 text-sm font-medium rounded-lg border transition-colors ${
      preset === days
        ? 'bg-emerald-600 text-white border-emerald-600'
        : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
    }`;

  return (
    <div>
      <h2 className="text-xl font-bold text-gray-900 mb-4">{title}</h2>
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end gap-4 justify-between">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => applyPreset(30)} className={presetBtnClass(30)}>
              Last 30 days
            </button>
            <button type="button" onClick={() => applyPreset(60)} className={presetBtnClass(60)}>
              Last 60 days
            </button>
            <button type="button" onClick={() => applyPreset(90)} className={presetBtnClass(90)}>
              Last 90 days
            </button>
            <button type="button" onClick={() => applyPreset(180)} className={presetBtnClass(180)}>
              Last 6 months
            </button>
            <button type="button" onClick={() => applyPreset(365)} className={presetBtnClass(365)}>
              Last 1 year
            </button>
          </div>

          <form onSubmit={applyCustomRange} className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">From</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="border border-gray-300 rounded-lg text-sm py-1.5 px-2 focus:ring-emerald-500 focus:border-emerald-500"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">To</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="border border-gray-300 rounded-lg text-sm py-1.5 px-2 focus:ring-emerald-500 focus:border-emerald-500"
                required
              />
            </div>
            <button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium py-1.5 px-4 rounded-lg"
            >
              Apply
            </button>
          </form>
        </div>

        {historyError && (
          <div className="p-3 rounded-lg text-sm bg-red-50 text-red-800">{historyError}</div>
        )}

        {historyLoading && chartData.length === 0 ? (
          <div className="h-80 flex items-center justify-center text-gray-500 text-sm">
            Loading price history...
          </div>
        ) : chartData.length === 0 ? (
          <div className="h-80 flex items-center justify-center text-gray-500 text-sm">
            No price history for this range.
          </div>
        ) : (
          <div className="h-80 w-full min-w-0 relative" style={{ minHeight: 320 }}>
            {historyLoading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/50 pointer-events-none">
                <div className="w-8 h-8 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="businessDate"
                  tick={{ fontSize: 11, fill: '#6b7280' }}
                  minTickGap={32}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#6b7280' }}
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => Number(v).toLocaleString()}
                />
                <Tooltip content={<PriceHistoryTooltip />} />
                <Line
                  type="monotone"
                  dataKey="closePrice"
                  name="Close"
                  stroke="#059669"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};

export default PriceHistoryChart;
