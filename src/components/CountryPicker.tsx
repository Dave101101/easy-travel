import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { countries, getCountry, mainCountries, type Country } from '../lib/countries';
import { normalizeName } from '../lib/names';
import { cx } from '../lib/format';

/** Accessible searchable country selector */
export function CountryPicker({
  value,
  onChange,
  label,
  placeholder = 'Select a country',
  includeTerritories = false,
  exclude = [],
  allowClear = false,
  className,
}: {
  value: string | null;
  onChange: (iso2: string | null) => void;
  label?: string;
  placeholder?: string;
  includeTerritories?: boolean;
  exclude?: string[];
  allowClear?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const selected = getCountry(value);
  const list = useMemo(() => {
    const base = (includeTerritories ? countries : mainCountries).filter((c) => !exclude.includes(c.iso2));
    if (!q.trim()) return base;
    const n = normalizeName(q);
    return base
      .filter((c) => normalizeName(c.name).includes(n) || c.iso2.toLowerCase() === n || c.iso3.toLowerCase() === n || normalizeName(c.capital ?? '').startsWith(n))
      .sort((a, b) => Number(!normalizeName(a.name).startsWith(n)) - Number(!normalizeName(b.name).startsWith(n)));
  }, [q, includeTerritories, exclude]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    setTimeout(() => inputRef.current?.focus(), 0);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const choose = (c: Country) => {
    onChange(c.iso2);
    setOpen(false);
    setQ('');
  };

  return (
    <div ref={ref} className={cx('relative', className)}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="input flex items-center justify-between gap-2 text-left"
      >
        <span className={cx('truncate', !selected && 'text-muted')}>{selected ? `${selected.flag} ${selected.name}` : placeholder}</span>
        <span className="flex items-center gap-1">
          {allowClear && selected && (
            <X
              className="h-4 w-4 text-muted hover:text-burnt"
              aria-label="Clear"
              onClick={(e) => {
                e.stopPropagation();
                onChange(null);
              }}
            />
          )}
          <ChevronDown className="h-4 w-4 text-muted" />
        </span>
      </button>
      {open && (
        <div className="absolute z-[1100] mt-2 w-full min-w-[260px] overflow-hidden rounded-xl border border-line bg-white shadow-[var(--shadow-lift)]">
          <div className="flex items-center gap-2 border-b border-line px-3">
            <Search className="h-4 w-4 text-muted" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, list.length - 1));
                else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
                else if (e.key === 'Enter' && list[active]) choose(list[active]);
                else if (e.key === 'Escape') setOpen(false);
              }}
              placeholder="Search countries…"
              aria-label="Search countries"
              className="w-full py-2.5 text-sm outline-none"
            />
          </div>
          <ul role="listbox" className="max-h-72 overflow-y-auto py-1">
            {list.length === 0 && <li className="px-4 py-3 text-sm text-muted">No matching country</li>}
            {list.map((c, i) => (
              <li
                key={c.iso2}
                role="option"
                aria-selected={c.iso2 === value}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(c)}
                className={cx('flex cursor-pointer items-center gap-2 px-4 py-2 text-sm', i === active && 'bg-sand', c.iso2 === value && 'font-semibold text-burnt')}
              >
                <span className="text-lg leading-none">{c.flag}</span>
                <span className="truncate">{c.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
