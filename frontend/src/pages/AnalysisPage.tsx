import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCompanyHistory } from '../services/api';
import PriceHistoryChart from '../components/PriceHistoryChart';
import { useSectors } from '../context/SectorsContext';
import { useCompanies } from '../context/CompaniesContext';
import {
  ChevronDown,
  Search,
  Play,
  Pause,
  Square,
  Loader2,
  Presentation,
} from 'lucide-react';

const SLIDE_MS = 30_000;

const toDateInput = (d: Date) => d.toISOString().slice(0, 10);

const daysAgo = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toDateInput(d);
};

const defaultChartRange = () => ({
  start: daysAgo(90),
  end: toDateInput(new Date()),
});

interface SearchDropdownProps {
  label: string;
  placeholder: string;
  valueLabel: string;
  options: { key: string; label: string; sublabel?: string }[];
  onSelect: (key: string) => void;
  onClear?: () => void;
  allowClear?: boolean;
  disabled?: boolean;
}

const SearchDropdown: React.FC<SearchDropdownProps> = ({
  label,
  placeholder,
  valueLabel,
  options,
  onSelect,
  onClear,
  allowClear = false,
  disabled = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (disabled) {
      setOpen(false);
      setQuery('');
    }
  }, [disabled]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.key.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  }, [options, query]);

  return (
    <div className={`relative ${disabled ? 'opacity-60 pointer-events-none' : ''}`} ref={rootRef}>
      <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 border border-gray-300 rounded-lg bg-white py-2.5 px-3 text-left text-sm hover:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:cursor-not-allowed disabled:bg-gray-50"
      >
        <span className={valueLabel ? 'text-gray-900 font-medium truncate' : 'text-gray-400 truncate'}>
          {valueLabel || placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && !disabled && (
        <div className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
          <div className="p-2 border-b border-gray-100">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Search ${label.toLowerCase()}...`}
                className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-md focus:ring-emerald-500 focus:border-emerald-500"
              />
            </div>
          </div>
          <ul className="max-h-56 overflow-y-auto py-1">
            {allowClear && (
              <li>
                <button
                  type="button"
                  className="w-full text-left px-3 py-2 text-sm text-gray-500 hover:bg-gray-50"
                  onClick={() => {
                    onClear?.();
                    setOpen(false);
                    setQuery('');
                  }}
                >
                  All sectors
                </button>
              </li>
            )}
            {filtered.length === 0 ? (
              <li className="px-3 py-3 text-sm text-gray-400 text-center">No matches</li>
            ) : (
              filtered.map((o) => (
                <li key={o.key}>
                  <button
                    type="button"
                    className="w-full text-left px-3 py-2 text-sm hover:bg-emerald-50"
                    onClick={() => {
                      onSelect(o.key);
                      setOpen(false);
                      setQuery('');
                    }}
                  >
                    <span className="font-medium text-gray-900">{o.label}</span>
                    {o.sublabel && (
                      <span className="block text-xs text-gray-500 truncate">{o.sublabel}</span>
                    )}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

const AnalysisPage: React.FC = () => {
  const { sectors } = useSectors();
  const { companies, loading: companiesLoading } = useCompanies();
  const [loading, setLoading] = useState(true);
  const [selectedSector, setSelectedSector] = useState<string>('');
  const [selectedSymbol, setSelectedSymbol] = useState<string>('');
  const [displaySymbol, setDisplaySymbol] = useState<string>('');

  const [slideshowActive, setSlideshowActive] = useState(false);
  const [slideshowPaused, setSlideshowPaused] = useState(false);
  const [progressMs, setProgressMs] = useState(0);
  const [transitioning, setTransitioning] = useState(false);
  const [chartRange, setChartRange] = useState(defaultChartRange);
  const [awaitingReady, setAwaitingReady] = useState(false);

  const progressRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);
  const lastUiUpdateRef = useRef(0);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const transitioningRef = useRef(false);
  const slideshowActiveRef = useRef(false);
  const displaySymbolRef = useRef('');
  const selectedSymbolRef = useRef('');
  const chartRangeRef = useRef(chartRange);
  const advanceRef = useRef<(dir: 1 | -1) => void>(() => {});

  const syncProgressBar = useCallback((ms: number) => {
    if (progressBarRef.current) {
      progressBarRef.current.style.width = `${Math.min(100, (ms / SLIDE_MS) * 100)}%`;
    }
  }, []);

  useEffect(() => {
    slideshowActiveRef.current = slideshowActive;
  }, [slideshowActive]);

  useEffect(() => {
    displaySymbolRef.current = displaySymbol;
  }, [displaySymbol]);

  useEffect(() => {
    selectedSymbolRef.current = selectedSymbol;
  }, [selectedSymbol]);

  useEffect(() => {
    chartRangeRef.current = chartRange;
  }, [chartRange]);

  useEffect(() => {
    if (!companiesLoading) {
      setLoading(false);
    }
  }, [companiesLoading]);

  const sectorOptions = useMemo(
    () => sectors.map((s) => ({ key: s, label: s })),
    [sectors]
  );

  const filteredCompanies = useMemo(() => {
    const slideshowCompanies = companies.filter((c) => c.showInSlideShow !== false);
    if (!selectedSector) return slideshowCompanies;
    return slideshowCompanies.filter((c) => c.sector === selectedSector);
  }, [companies, selectedSector]);

  const companyOptions = useMemo(
    () =>
      filteredCompanies.map((c) => ({
        key: c.symbol,
        label: c.symbol,
        sublabel: c.name,
      })),
    [filteredCompanies]
  );

  const selectedCompany = companies.find((c) => c.symbol === selectedSymbol);
  const displayCompany = companies.find((c) => c.symbol === displaySymbol);

  const currentIndex = useMemo(() => {
    if (!displaySymbol) return -1;
    return filteredCompanies.findIndex((c) => c.symbol === displaySymbol);
  }, [filteredCompanies, displaySymbol]);

  const prevSymbol =
    filteredCompanies.length > 0 && currentIndex >= 0
      ? filteredCompanies[
          (currentIndex - 1 + filteredCompanies.length) % filteredCompanies.length
        ].symbol
      : '';
  const nextSymbol =
    filteredCompanies.length > 0 && currentIndex >= 0
      ? filteredCompanies[(currentIndex + 1) % filteredCompanies.length].symbol
      : '';

  const stopSlideshow = useCallback(() => {
    setSlideshowActive(false);
    setSlideshowPaused(false);
    setProgressMs(0);
    progressRef.current = 0;
    lastUiUpdateRef.current = 0;
    lastTickRef.current = null;
    syncProgressBar(0);
    setTransitioning(false);
    transitioningRef.current = false;
    setAwaitingReady(false);
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, [syncProgressBar]);

  useEffect(() => {
    if (
      selectedSymbol &&
      selectedSector &&
      !filteredCompanies.some((c) => c.symbol === selectedSymbol)
    ) {
      setSelectedSymbol('');
      setDisplaySymbol('');
      stopSlideshow();
    }
  }, [selectedSector, selectedSymbol, filteredCompanies, stopSlideshow]);

  useEffect(() => {
    if (!selectedSector && slideshowActive) {
      stopSlideshow();
    }
  }, [selectedSector, slideshowActive, stopSlideshow]);

  const advanceTo = useCallback(async (targetSymbol: string) => {
    if (!targetSymbol || transitioningRef.current) return;
    transitioningRef.current = true;
    setTransitioning(true);
    setAwaitingReady(false);
    lastTickRef.current = null;

    const range = chartRangeRef.current;
    const start = range.start || daysAgo(90);
    const end = range.end || toDateInput(new Date());

    try {
      await getCompanyHistory(targetSymbol, start, end);
    } catch (err) {
      console.error('Prefetch failed', err);
    }

    // Update refs immediately so onHistoryReady does not race with stale closures
    selectedSymbolRef.current = targetSymbol;
    displaySymbolRef.current = targetSymbol;
    setSelectedSymbol(targetSymbol);
    setDisplaySymbol(targetSymbol);
    setAwaitingReady(true);
  }, []);

  const advance = useCallback(
    (dir: 1 | -1) => {
      if (!filteredCompanies.length) return;
      let idx = filteredCompanies.findIndex((c) => c.symbol === displaySymbolRef.current);
      if (idx < 0) {
        idx = filteredCompanies.findIndex((c) => c.symbol === selectedSymbolRef.current);
      }
      if (idx < 0) idx = 0;
      const nextIdx = (idx + dir + filteredCompanies.length) % filteredCompanies.length;
      void advanceTo(filteredCompanies[nextIdx].symbol);
    },
    [filteredCompanies, advanceTo]
  );

  advanceRef.current = advance;

  const startSlideshow = () => {
    if (!selectedSector || filteredCompanies.length === 0) return;

    // Ensure default 90-day range exists before any prefetch/mount
    const range =
      chartRangeRef.current.start && chartRangeRef.current.end
        ? chartRangeRef.current
        : defaultChartRange();
    chartRangeRef.current = range;
    setChartRange(range);

    let startIdx = filteredCompanies.findIndex((c) => c.symbol === selectedSymbol);
    if (startIdx < 0) startIdx = 0;
    const startSym = filteredCompanies[startIdx].symbol;

    setSlideshowActive(true);
    setSlideshowPaused(false);
    setProgressMs(0);
    progressRef.current = 0;
    lastUiUpdateRef.current = 0;
    lastTickRef.current = null;
    syncProgressBar(0);

    if (displaySymbol === startSym && selectedSymbol === startSym) {
      setAwaitingReady(false);
      setTransitioning(false);
      transitioningRef.current = false;
      lastTickRef.current = performance.now();
    } else {
      // Mount chart immediately so ResponsiveContainer can lay out,
      // then wait for onHistoryReady before starting the dwell timer.
      transitioningRef.current = true;
      setTransitioning(true);
      selectedSymbolRef.current = startSym;
      displaySymbolRef.current = startSym;
      setSelectedSymbol(startSym);
      setDisplaySymbol(startSym);
      setAwaitingReady(true);

      void (async () => {
        try {
          await getCompanyHistory(startSym, range.start, range.end);
        } catch (err) {
          console.error('Prefetch failed', err);
        }
      })();
    }
  };

  const handleHistoryReady = useCallback((symbol: string) => {
    if (!slideshowActiveRef.current) return;
    if (symbol !== displaySymbolRef.current && symbol !== selectedSymbolRef.current) {
      return;
    }

    setTransitioning(false);
    transitioningRef.current = false;
    setAwaitingReady(false);
    setProgressMs(0);
    progressRef.current = 0;
    lastUiUpdateRef.current = 0;
    syncProgressBar(0);
    lastTickRef.current = performance.now();
  }, [syncProgressBar]);

  const handleRangeChange = useCallback((start: string, end: string) => {
    setChartRange({ start, end });
  }, []);

  useEffect(() => {
    if (!slideshowActive || slideshowPaused || transitioning || awaitingReady) {
      lastTickRef.current = null;
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const UI_THROTTLE_MS = 250;

    const tick = (now: number) => {
      if (lastTickRef.current == null) {
        lastTickRef.current = now;
      }
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      progressRef.current = Math.min(SLIDE_MS, progressRef.current + delta);

      // Update bar every frame via DOM — avoid re-rendering the chart
      syncProgressBar(progressRef.current);

      // Throttle React state (countdown label only)
      if (now - lastUiUpdateRef.current >= UI_THROTTLE_MS) {
        lastUiUpdateRef.current = now;
        setProgressMs(progressRef.current);
      }

      if (progressRef.current >= SLIDE_MS) {
        progressRef.current = 0;
        lastUiUpdateRef.current = 0;
        syncProgressBar(0);
        setProgressMs(0);
        advanceRef.current(1);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [slideshowActive, slideshowPaused, transitioning, awaitingReady, syncProgressBar]);

  const onSelectCompany = (key: string) => {
    if (slideshowActive) return;
    selectedSymbolRef.current = key;
    displaySymbolRef.current = key;
    setSelectedSymbol(key);
    setDisplaySymbol(key);
  };

  const onSelectSector = (key: string) => {
    if (slideshowActive) return;
    stopSlideshow();
    setSelectedSector(key);
  };

  const progressPct = Math.min(100, (progressMs / SLIDE_MS) * 100);
  const remainingSec = Math.ceil((SLIDE_MS - progressMs) / 1000);
  const chartSymbol = displaySymbol || selectedSymbol;

  if (loading) {
    return <div className="py-12 text-center text-gray-500">Loading analysis...</div>;
  }

  return (
    <div
      className={
        slideshowActive
          ? 'flex flex-col gap-6 md:min-h-[calc(100dvh-3rem)]'
          : 'space-y-6'
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Analysis</h1>
          <p className="text-sm text-gray-500 mt-1">
            Select a sector and company to view price history.
          </p>
        </div>

        {selectedSector && filteredCompanies.length > 0 && (
          <button
            type="button"
            onClick={() => (slideshowActive ? stopSlideshow() : startSlideshow())}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              slideshowActive
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {slideshowActive ? (
              <>
                <Square className="w-4 h-4" />
                Stop slideshow
              </>
            ) : (
              <>
                <Presentation className="w-4 h-4" />
                Slideshow
              </>
            )}
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <SearchDropdown
            label="Sector"
            placeholder="All sectors"
            valueLabel={selectedSector}
            options={sectorOptions}
            allowClear
            disabled={slideshowActive}
            onClear={() => {
              stopSlideshow();
              setSelectedSector('');
            }}
            onSelect={onSelectSector}
          />
          <SearchDropdown
            label="Company"
            placeholder="Search and select a company"
            valueLabel={
              selectedCompany
                ? `${selectedCompany.symbol} — ${selectedCompany.name}`
                : ''
            }
            options={companyOptions}
            disabled={slideshowActive}
            onSelect={onSelectCompany}
          />
        </div>
      </div>

      {chartSymbol ? (
        <div className="relative">
          {(transitioning || awaitingReady) && slideshowActive && (
            <div className="absolute top-0 right-0 z-10 p-2">
              <Loader2 className="w-6 h-6 text-emerald-600 animate-spin" />
            </div>
          )}
          <PriceHistoryChart
            symbol={chartSymbol}
            title={
              <>
                Price History —{' '}
                <Link
                  to={`/company/${encodeURIComponent(chartSymbol)}`}
                  className="text-emerald-700 hover:text-emerald-800 hover:underline"
                >
                  {displayCompany?.symbol || selectedCompany?.symbol || chartSymbol}
                </Link>
              </>
            }
            initialFromDate={chartRange.start}
            initialToDate={chartRange.end}
            onRangeChange={handleRangeChange}
            onHistoryReady={handleHistoryReady}
          />
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-dashed border-gray-200 p-12 text-center text-gray-500">
          Select a company to view its price chart
          {selectedSector ? ', or start a sector slideshow.' : '.'}
        </div>
      )}

      {slideshowActive && (
          <div className="md:mt-auto pt-2">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 px-4 py-3">
              <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={transitioning || awaitingReady || filteredCompanies.length < 2}
                onClick={() => advance(-1)}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 min-w-[5.5rem]"
                title="Previous"
              >
                ← {prevSymbol || 'Prev'}
              </button>

              <button
                type="button"
                disabled={transitioning || awaitingReady}
                onClick={() => setSlideshowPaused((p) => !p)}
                className="shrink-0 p-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50"
                title={slideshowPaused ? 'Resume' : 'Pause'}
              >
                {slideshowPaused ? (
                  <Play className="w-5 h-5 text-emerald-600" />
                ) : (
                  <Pause className="w-5 h-5 text-gray-700" />
                )}
              </button>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="h-2.5 w-full bg-gray-100 rounded-full overflow-hidden">
                  <div
                    ref={progressBarRef}
                    className={`h-full rounded-full ${
                      slideshowPaused ? 'bg-amber-400' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-gray-500 tabular-nums px-0.5">
                  <span>
                    {(transitioning || awaitingReady) && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Loading…
                      </span>
                    )}
                    {!transitioning && !awaitingReady && (
                      <>{slideshowPaused ? 'Paused' : `${remainingSec}s left`}</>
                    )}
                  </span>
                  <span>
                    {Math.max(0, currentIndex) + 1}/{filteredCompanies.length}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={transitioning || awaitingReady || filteredCompanies.length < 2}
                onClick={() => advance(1)}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50 min-w-[5.5rem] justify-end"
                title="Next"
              >
                {nextSymbol || 'Next'} →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalysisPage;
