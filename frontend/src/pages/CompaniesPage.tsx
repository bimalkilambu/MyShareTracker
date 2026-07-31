import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  addCompany,
  updateCompany,
  deleteCompany,
  syncCompanies,
} from '../services/api';
import type { Company } from '../models/types';
import Toggle from '../components/Toggle';
import Toast from '../components/Toast';
import { useSectors } from '../context/SectorsContext';
import { useCompanies } from '../context/CompaniesContext';
import {
  PlusCircle,
  Search,
  Pencil,
  Trash2,
  X,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Loader2,
  Star,
} from 'lucide-react';

type ModalMode = 'add' | 'edit' | null;

const CompaniesPage: React.FC = () => {
  const navigate = useNavigate();
  const { sectors } = useSectors();
  const { companies, loading, refreshCompanies, setCompanies } = useCompanies();
  const [searchQuery, setSearchQuery] = useState('');
  const [onlySlideShow, setOnlySlideShow] = useState(true);
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const clearMessage = useCallback(() => setMessage(null), []);
  const [collapsedSectors, setCollapsedSectors] = useState<Set<string>>(() => new Set());
  const [togglingSymbol, setTogglingSymbol] = useState<string | null>(null);

  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [formSymbol, setFormSymbol] = useState('');
  const [formName, setFormName] = useState('');
  const [formSector, setFormSector] = useState('');
  const [formShowInSlideShow, setFormShowInSlideShow] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingSymbol, setEditingSymbol] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Company | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (sectors.length > 0) {
      setFormSector((prev) => prev || sectors[0]);
    }
  }, [sectors]);

  const defaultSector = sectors[0] || '';

  const openAddModal = () => {
    setModalMode('add');
    setEditingSymbol(null);
    setFormSymbol('');
    setFormName('');
    setFormSector(defaultSector);
    setFormShowInSlideShow(true);
    setMessage(null);
  };

  const openEditModal = (company: Company, e: React.MouseEvent) => {
    e.stopPropagation();
    setModalMode('edit');
    setEditingSymbol(company.symbol);
    setFormSymbol(company.symbol);
    setFormName(company.name);
    setFormSector(company.sector || defaultSector);
    setFormShowInSlideShow(company.showInSlideShow !== false);
    setMessage(null);
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingSymbol(null);
    setSubmitting(false);
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formSector) return;
    if (modalMode === 'add' && !formSymbol.trim()) return;

    setSubmitting(true);
    setMessage(null);
    try {
      if (modalMode === 'add') {
        await addCompany({
          symbol: formSymbol.toUpperCase().trim(),
          name: formName.trim(),
          sector: formSector,
          showInSlideShow: formShowInSlideShow,
        });
        setMessage({
          type: 'success',
          text: `Company "${formSymbol.toUpperCase().trim()}" registered.`,
        });
      } else if (modalMode === 'edit' && editingSymbol) {
        const existing = companies.find((c) => c.symbol === editingSymbol);
        await updateCompany(editingSymbol, {
          name: formName.trim(),
          sector: formSector,
          showInSlideShow: formShowInSlideShow,
          tradingStartDate: existing?.tradingStartDate ?? null,
          isStarred: existing?.isStarred ?? false,
        });
        setMessage({
          type: 'success',
          text: `Company "${editingSymbol}" updated.`,
        });
      }
      closeModal();
      await refreshCompanies();
    } catch (error: any) {
      const errMsg =
        error.response?.data?.error ||
        (modalMode === 'add' ? 'Failed to register company' : 'Failed to update company');
      setMessage({ type: 'error', text: errMsg });
    } finally {
      setSubmitting(false);
    }
  };

  const openDeleteModal = (company: Company, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteTarget(company);
    setMessage(null);
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeleteTarget(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setMessage(null);
    try {
      await deleteCompany(deleteTarget.symbol);
      setMessage({ type: 'success', text: `Company "${deleteTarget.symbol}" deleted.` });
      setDeleteTarget(null);
      await refreshCompanies();
    } catch (error: any) {
      const errMsg = error.response?.data?.error || 'Failed to delete company';
      setMessage({ type: 'error', text: errMsg });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleSlideShow = async (company: Company, checked: boolean) => {
    const prev = company.showInSlideShow !== false;
    setTogglingSymbol(company.symbol);
    setCompanies((list) =>
      list.map((c) =>
        c.symbol === company.symbol ? { ...c, showInSlideShow: checked } : c
      )
    );
    try {
      await updateCompany(company.symbol, {
        name: company.name,
        sector: company.sector || 'Others',
        showInSlideShow: checked,
        tradingStartDate: company.tradingStartDate ?? null,
        isStarred: company.isStarred ?? false,
      });
    } catch (error: any) {
      setCompanies((list) =>
        list.map((c) =>
          c.symbol === company.symbol ? { ...c, showInSlideShow: prev } : c
        )
      );
      const errMsg = error.response?.data?.error || 'Failed to update slideshow flag';
      setMessage({ type: 'error', text: errMsg });
    } finally {
      setTogglingSymbol(null);
    }
  };

  const handleToggleStar = async (company: Company, starred: boolean) => {
    const prev = company.isStarred === true;
    setTogglingSymbol(company.symbol);
    setCompanies((list) =>
      list.map((c) =>
        c.symbol === company.symbol ? { ...c, isStarred: starred } : c
      )
    );
    try {
      await updateCompany(company.symbol, {
        name: company.name,
        sector: company.sector || 'Others',
        showInSlideShow: company.showInSlideShow !== false,
        tradingStartDate: company.tradingStartDate ?? null,
        isStarred: starred,
      });
    } catch (error: any) {
      setCompanies((list) =>
        list.map((c) =>
          c.symbol === company.symbol ? { ...c, isStarred: prev } : c
        )
      );
      const errMsg = error.response?.data?.error || 'Failed to update star flag';
      setMessage({ type: 'error', text: errMsg });
    } finally {
      setTogglingSymbol(null);
    }
  };

  const toggleSectorCollapse = (sector: string) => {
    setCollapsedSectors((prev) => {
      const next = new Set(prev);
      if (next.has(sector)) next.delete(sector);
      else next.add(sector);
      return next;
    });
  };

  const handleSync = async () => {
    setSyncing(true);
    setMessage(null);
    try {
      const result = await syncCompanies();
      await refreshCompanies();
      const upserted = (result as any)?.companiesUpserted ?? (result as any)?.companies_upserted;
      setMessage({
        type: 'success',
        text:
          typeof upserted === 'number'
            ? `Sync complete.`
            : 'Companies synced from NEPSE.',
      });
    } catch (error: any) {
      const errMsg =
        error.response?.data?.detail || error.response?.data?.error || 'Failed to sync companies';
      setMessage({ type: 'error', text: String(errMsg) });
    } finally {
      setSyncing(false);
    }
  };

  const filteredCompanies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return companies.filter((c) => {
      if (onlySlideShow && c.showInSlideShow === false) return false;
      if (onlyStarred && c.isStarred !== true) return false;
      if (!q) return true;
      return (
        c.symbol.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.sector.toLowerCase().includes(q)
      );
    });
  }, [companies, searchQuery, onlySlideShow, onlyStarred]);

  const sectorGroups = useMemo(() => {
    const groups: { sector: string; companies: Company[] }[] = [];
    const indexBySector = new Map<string, number>();

    for (const company of filteredCompanies) {
      const sector = company.sector || 'Others';
      let idx = indexBySector.get(sector);
      if (idx === undefined) {
        idx = groups.length;
        indexBySector.set(sector, idx);
        groups.push({ sector, companies: [] });
      }
      groups[idx].companies.push(company);
    }
    return groups;
  }, [filteredCompanies]);

  const formatLtp = (value?: number | null) => {
    const ltp = Number(value);
    if (!Number.isFinite(ltp) || ltp <= 0) return '—';
    return ltp.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  return (
    <div className="space-y-6">
      {message && (
        <Toast message={message.text} type={message.type} onClose={clearMessage} />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900">Companies</h1>
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center justify-center p-1.5 rounded-md text-gray-500 hover:text-emerald-600 hover:bg-emerald-50 disabled:opacity-50"
            title="Sync companies from NEPSE"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
          </button>
          <span title="Show in slideshow only">
            <Toggle
              id="filter-slideshow-only"
              checked={onlySlideShow}
              onChange={setOnlySlideShow}
            />
          </span>
          <button
            type="button"
            onClick={() => setOnlyStarred((prev) => !prev)}
            className={`inline-flex items-center justify-center p-1.5 rounded-md transition-colors ${
              onlyStarred
                ? 'text-amber-500 hover:text-amber-600 hover:bg-amber-50'
                : 'text-gray-400 hover:text-amber-500 hover:bg-amber-50'
            }`}
            title="Show starred only"
          >
            <Star className={`w-4 h-4 ${onlyStarred ? 'fill-current' : ''}`} />
          </button>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search symbol, name, sector..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            Add Company
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          </div>
        ) : companies.length === 0 ? (
          <div className="py-12 text-center text-gray-500">
            No companies registered yet. Add one or sync from NEPSE.
          </div>
        ) : filteredCompanies.length === 0 ? (
          <div className="py-12 text-center text-gray-500">
            No companies match &quot;{searchQuery}&quot;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                  <th className="px-2 py-3 w-10" aria-label="Star" />
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Symbol</th>
                  <th className="px-4 py-3 text-center">Show In Slideshow</th>
                  <th className="px-4 py-3">LTP</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sectorGroups.map((group) => {
                  const isCollapsed = collapsedSectors.has(group.sector);
                  return (
                    <React.Fragment key={group.sector}>
                      <tr className="bg-emerald-50/80">
                        <td colSpan={6} className="px-2 py-1.5">
                          <button
                            type="button"
                            onClick={() => toggleSectorCollapse(group.sector)}
                            className="w-full flex items-center gap-2 px-2 py-1.5 text-left text-sm font-bold text-emerald-900 hover:bg-emerald-100/60 rounded-lg"
                          >
                            {isCollapsed ? (
                              <ChevronRight className="w-4 h-4 shrink-0" />
                            ) : (
                              <ChevronDown className="w-4 h-4 shrink-0" />
                            )}
                            <span>{group.sector}</span>
                            <span className="text-xs font-medium text-emerald-700">
                              ({group.companies.length})
                            </span>
                          </button>
                        </td>
                      </tr>
                      {!isCollapsed &&
                        group.companies.map((comp) => (
                          <tr
                            key={comp.symbol}
                            onClick={() =>
                              navigate(`/company/${encodeURIComponent(comp.symbol)}`)
                            }
                            className="border-t border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors"
                          >
                            <td className="px-2 py-3 text-center">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (togglingSymbol !== comp.symbol) {
                                    handleToggleStar(comp, comp.isStarred !== true);
                                  }
                                }}
                                disabled={togglingSymbol === comp.symbol}
                                className={`p-1 rounded-md transition-colors disabled:opacity-50 ${
                                  comp.isStarred
                                    ? 'text-amber-500 hover:text-amber-600 hover:bg-amber-50'
                                    : 'text-gray-300 hover:text-amber-500 hover:bg-amber-50'
                                }`}
                                title={comp.isStarred ? 'Remove star' : 'Star company'}
                              >
                                <Star
                                  className={`w-4 h-4 ${comp.isStarred ? 'fill-current' : ''}`}
                                />
                              </button>
                            </td>
                            <td className="px-4 py-3 font-medium text-gray-900">{comp.name}</td>
                            <td className="px-4 py-3 font-semibold text-emerald-700">
                              {comp.symbol}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <div className="inline-flex justify-center">
                                <Toggle
                                  id={`slideshow-${comp.symbol}`}
                                  checked={comp.showInSlideShow !== false}
                                  disabled={togglingSymbol === comp.symbol}
                                  onChange={(checked) => handleToggleSlideShow(comp, checked)}
                                />
                              </div>
                            </td>
                            <td className="px-4 py-3 text-gray-600 tabular-nums">
                              {formatLtp(comp.lastTradedPrice)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div
                                className="inline-flex items-center gap-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => openEditModal(comp, e)}
                                  className="p-1.5 text-gray-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                                  title="Edit company"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => openDeleteModal(comp, e)}
                                  className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                  title="Delete company"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={closeModal} />
          <div className="relative bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">
                {modalMode === 'add' ? 'Add Company' : 'Edit Company'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Stock Symbol
                </label>
                <input
                  type="text"
                  value={formSymbol}
                  onChange={(e) => setFormSymbol(e.target.value)}
                  disabled={modalMode === 'edit'}
                  placeholder="e.g. NABIL"
                  className={`w-full border-gray-300 rounded-lg shadow-sm focus:ring-emerald-500 focus:border-emerald-500 py-2 px-3 border uppercase font-semibold ${
                    modalMode === 'edit' ? 'bg-gray-50 text-gray-500 cursor-not-allowed' : ''
                  }`}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Nabil Bank Limited"
                  className="w-full border-gray-300 rounded-lg shadow-sm focus:ring-emerald-500 focus:border-emerald-500 py-2 px-3 border"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Sector</label>
                <select
                  value={formSector}
                  onChange={(e) => setFormSector(e.target.value)}
                  className="w-full border-gray-300 rounded-lg shadow-sm focus:ring-emerald-500 focus:border-emerald-500 py-2 px-3 border"
                  required
                >
                  {!sectors.includes(formSector) && formSector && (
                    <option value={formSector}>{formSector}</option>
                  )}
                  {sectors.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <Toggle
                id="form-show-slideshow"
                checked={formShowInSlideShow}
                onChange={setFormShowInSlideShow}
                label="Show in slideshow"
              />

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-2.5 px-4 rounded-lg disabled:opacity-50"
                >
                  {submitting
                    ? 'Saving...'
                    : modalMode === 'add'
                      ? 'Add Company'
                      : 'Save changes'}
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={closeDeleteModal} />
          <div className="relative bg-white rounded-xl shadow-xl border border-gray-100 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Delete company</h2>
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleting}
                className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg disabled:opacity-50"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-gray-600">
              Delete{' '}
              <span className="font-semibold text-gray-900">
                {deleteTarget.symbol} — {deleteTarget.name}
              </span>
              ? This cannot be undone. Companies with linked transactions cannot be deleted.
            </p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-medium py-2.5 px-4 rounded-lg disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleting}
                className="px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompaniesPage;
