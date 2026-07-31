import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search } from 'lucide-react';

export interface SymbolOption {
  symbol: string;
  name?: string;
}

interface SymbolComboboxProps {
  value: string;
  options: SymbolOption[];
  onChange: (symbol: string) => void;
  className?: string;
}

interface MenuPos {
  top: number;
  left: number;
  minWidth: number;
}

const SymbolCombobox: React.FC<SymbolComboboxProps> = ({
  value,
  options,
  onChange,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState<MenuPos | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePos = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    setPos({
      top: rect.bottom + 2,
      left: rect.left,
      minWidth: Math.max(rect.width, 224),
    });
  }, []);

  useEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    updatePos();
    const onReposition = () => updatePos();
    window.addEventListener('scroll', onReposition, true);
    window.addEventListener('resize', onReposition);
    return () => {
      window.removeEventListener('scroll', onReposition, true);
      window.removeEventListener('resize', onReposition);
    };
  }, [open, updatePos]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
      setQuery('');
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.symbol.toLowerCase().includes(q) ||
        (o.name && o.name.toLowerCase().includes(q))
    );
  }, [options, query]);

  const menu =
    open &&
    pos &&
    createPortal(
      <div
        ref={menuRef}
        style={{
          position: 'fixed',
          top: pos.top,
          left: pos.left,
          minWidth: pos.minWidth,
        }}
        className="z-[100] w-56 bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden"
      >
        <div className="p-1.5 border-b border-gray-100">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ticker..."
              className="w-full pl-7 pr-2 py-1.5 text-xs border border-gray-200 rounded-md focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>
        </div>
        <ul className="max-h-48 overflow-y-auto py-0.5">
          {filtered.length === 0 ? (
            <li className="px-2.5 py-2 text-xs text-gray-400 text-center">No matches</li>
          ) : (
            filtered.map((o) => (
              <li key={o.symbol}>
                <button
                  type="button"
                  className={`w-full text-left px-2.5 py-1.5 text-xs hover:bg-emerald-50 ${
                    value === o.symbol ? 'bg-emerald-50' : ''
                  }`}
                  onClick={() => {
                    onChange(o.symbol);
                    setOpen(false);
                    setQuery('');
                  }}
                >
                  <span className="font-semibold text-gray-900">{o.symbol}</span>
                  {o.name && (
                    <span className="block text-[10px] text-gray-500 truncate">{o.name}</span>
                  )}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>,
      document.body
    );

  return (
    <div className={`relative ${className}`} ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-28 flex items-center justify-between gap-1 border border-gray-300 rounded px-1.5 py-0.5 text-xs bg-white font-semibold text-left hover:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-500"
      >
        <span className={`truncate ${value ? 'text-gray-900' : 'text-gray-400 font-normal'}`}>
          {value || '-- Ticker --'}
        </span>
        <ChevronDown
          className={`w-3 h-3 text-gray-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {menu}
    </div>
  );
};

export default SymbolCombobox;
