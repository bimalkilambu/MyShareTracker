import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  getCompanyDetails,
  updateCompany,
  fetchTradingStartDate,
} from '../services/api';
import type { CompanyDetails } from '../models/types';
import { ArrowLeft, Pencil, X, Loader2, Star } from 'lucide-react';
import CompanyDetailContent from '../components/CompanyDetailContent';
import Toggle from '../components/Toggle';
import { useSectors } from '../context/SectorsContext';

const CompanyDetail: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { sectors } = useSectors();
  const params = useParams();
  const rawPath = params['*'] ?? '';
  let symbol: string | undefined;
  try {
    symbol = rawPath ? decodeURIComponent(rawPath) : undefined;
  } catch {
    symbol = rawPath || undefined;
  }
  const [details, setDetails] = useState<CompanyDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editSector, setEditSector] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingFlag, setSavingFlag] = useState(false);
  const [togglingStar, setTogglingStar] = useState(false);
  const [fetchingDate, setFetchingDate] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleBack = () => {
    if (location.key !== 'default') {
      navigate(-1);
    } else {
      navigate('/companies');
    }
  };

  useEffect(() => {
    const fetchDetails = async () => {
      if (!symbol) return;
      setLoading(true);
      try {
        const data = await getCompanyDetails(symbol);
        setDetails(data);
        setEditName(data.name || '');
        setEditSector(data.sector || sectors[0] || '');

        if (!data.tradingStartDate) {
          setFetchingDate(true);
          try {
            const dateRes = await fetchTradingStartDate(symbol);
            const tradingStartDate = dateRes.tradingStartDate;
            if (tradingStartDate) {
              const updated = await updateCompany(symbol, {
                name: data.name,
                sector: data.sector || sectors[0] || 'Others',
                showInSlideShow: data.showInSlideShow !== false,
                tradingStartDate,
                isStarred: data.isStarred ?? false,
              });
              setDetails((prev) =>
                prev
                  ? {
                      ...prev,
                      tradingStartDate: updated.tradingStartDate ?? tradingStartDate,
                      showInSlideShow: updated.showInSlideShow ?? prev.showInSlideShow,
                      isStarred: updated.isStarred ?? prev.isStarred,
                      lastTradedPrice: updated.lastTradedPrice ?? prev.lastTradedPrice,
                    }
                  : prev
              );
            }
          } catch (err) {
            console.error('Failed to fetch trading start date', err);
          } finally {
            setFetchingDate(false);
          }
        }
      } catch (error) {
        console.error('Failed to fetch company details', error);
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [symbol]);

  const startEdit = () => {
    if (!details) return;
    setEditName(details.name || '');
    setEditSector(details.sector || sectors[0] || '');
    setEditing(true);
    setMessage(null);
  };

  const cancelEdit = () => {
    if (!details) return;
    setEditName(details.name || '');
    setEditSector(details.sector || sectors[0] || '');
    setEditing(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!symbol || !editName.trim() || !editSector) return;

    setSaving(true);
    setMessage(null);
    try {
      const updated = await updateCompany(symbol, {
        name: editName.trim(),
        sector: editSector,
        showInSlideShow: details?.showInSlideShow !== false,
        tradingStartDate: details?.tradingStartDate ?? null,
        isStarred: details?.isStarred ?? false,
      });
      setDetails((prev) =>
        prev
          ? {
              ...prev,
              name: updated.name,
              sector: updated.sector,
              showInSlideShow: updated.showInSlideShow,
              tradingStartDate: updated.tradingStartDate,
              isStarred: updated.isStarred ?? prev.isStarred,
              lastTradedPrice: updated.lastTradedPrice ?? prev.lastTradedPrice,
            }
          : prev
      );
      setEditing(false);
      setMessage({ type: 'success', text: 'Company details updated.' });
    } catch (error: any) {
      const errMsg = error.response?.data?.error || 'Failed to update company';
      setMessage({ type: 'error', text: errMsg });
    } finally {
      setSaving(false);
    }
  };

  const handleShowInSlideShowChange = async (checked: boolean) => {
    if (!symbol || !details) return;
    setSavingFlag(true);
    setMessage(null);
    try {
      const updated = await updateCompany(symbol, {
        name: details.name,
        sector: details.sector || 'Others',
        showInSlideShow: checked,
        tradingStartDate: details.tradingStartDate ?? null,
        isStarred: details.isStarred ?? false,
      });
      setDetails((prev) =>
        prev
          ? {
              ...prev,
              showInSlideShow: updated.showInSlideShow ?? checked,
            }
          : prev
      );
    } catch (error: any) {
      const errMsg = error.response?.data?.error || 'Failed to update slideshow flag';
      setMessage({ type: 'error', text: errMsg });
    } finally {
      setSavingFlag(false);
    }
  };

  const handleToggleStar = async () => {
    if (!symbol || !details || togglingStar) return;
    const prev = details.isStarred === true;
    const next = !prev;
    setTogglingStar(true);
    setDetails((d) => (d ? { ...d, isStarred: next } : d));
    try {
      await updateCompany(symbol, {
        name: details.name,
        sector: details.sector || 'Others',
        showInSlideShow: details.showInSlideShow !== false,
        tradingStartDate: details.tradingStartDate ?? null,
        isStarred: next,
      });
    } catch (error: any) {
      setDetails((d) => (d ? { ...d, isStarred: prev } : d));
      const errMsg = error.response?.data?.error || 'Failed to update star flag';
      setMessage({ type: 'error', text: errMsg });
    } finally {
      setTogglingStar(false);
    }
  };

  const formatLtp = (value?: number | null) => {
    const ltp = Number(value);
    if (!Number.isFinite(ltp) || ltp <= 0) return '—';
    return ltp.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
      </div>
    );
  }
  if (!details) return <div className="p-8 text-red-500">Failed to load data.</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center space-x-4 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            className="p-2 rounded-full hover:bg-gray-100 text-gray-500 shrink-0"
            title="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-2xl font-bold text-gray-900 truncate">
                {details.name || symbol} ({symbol})
              </h1>
              <button
                type="button"
                onClick={handleToggleStar}
                disabled={togglingStar}
                className={`p-1 rounded-md shrink-0 transition-colors disabled:opacity-50 ${
                  details.isStarred
                    ? 'text-amber-500 hover:text-amber-600 hover:bg-amber-50'
                    : 'text-gray-300 hover:text-amber-500 hover:bg-amber-50'
                }`}
                title={details.isStarred ? 'Remove star' : 'Star company'}
              >
                <Star className={`w-5 h-5 ${details.isStarred ? 'fill-current' : ''}`} />
              </button>
            </div>
            {details.sector && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100 mt-1">
                Sector: {details.sector}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={startEdit}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg border border-emerald-100 shrink-0"
        >
          <Pencil className="w-4 h-4" />
          Edit details
        </button>
      </div>

      {message && (
        <div
          className={`p-4 rounded-lg text-sm ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800'
              : 'bg-red-50 text-red-800'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8">
        <div className="inline-flex items-center gap-2">
          <Toggle
            id="detail-show-slideshow"
            checked={details.showInSlideShow !== false}
            disabled={savingFlag}
            onChange={handleShowInSlideShowChange}
            label="Show in slideshow"
          />
          {savingFlag && <span className="text-xs text-gray-400">Saving…</span>}
        </div>
        <div className="text-sm text-gray-700">
          <span className="font-medium text-gray-900">Trading start date: </span>
          {fetchingDate ? (
            <span className="text-gray-400">Fetching…</span>
          ) : details.tradingStartDate ? (
            <span className="tabular-nums">{String(details.tradingStartDate).slice(0, 10)}</span>
          ) : (
            <span className="text-gray-400">Not available</span>
          )}
        </div>
        <div className="text-sm text-gray-700">
          <span className="font-medium text-gray-900">LTP: </span>
          <span className="tabular-nums">{formatLtp(details.lastTradedPrice)}</span>
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={cancelEdit} />
          <div className="relative bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Edit Company</h2>
              <button
                type="button"
                onClick={cancelEdit}
                className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg"
                title="Cancel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Stock Symbol</label>
                <input
                  type="text"
                  value={symbol}
                  disabled
                  className="w-full border-gray-200 bg-gray-50 text-gray-500 rounded-lg py-2 px-3 border uppercase font-semibold cursor-not-allowed"
                />
                <p className="text-xs text-gray-500 mt-1">Stock symbol cannot be changed.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Company Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full border-gray-300 rounded-lg shadow-sm focus:ring-emerald-500 focus:border-emerald-500 py-2 px-3 border"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Sector</label>
                <select
                  value={editSector}
                  onChange={(e) => setEditSector(e.target.value)}
                  className="w-full border-gray-300 rounded-lg shadow-sm focus:ring-emerald-500 focus:border-emerald-500 py-2 px-3 border"
                  required
                >
                  {!sectors.includes(editSector) && editSector && (
                    <option value={editSector}>{editSector}</option>
                  )}
                  {sectors.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-2.5 px-4 rounded-lg disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CompanyDetailContent details={details} />
    </div>
  );
};

export default CompanyDetail;
