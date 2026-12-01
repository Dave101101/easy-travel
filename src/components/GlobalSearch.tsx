import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, MapPin, Globe2 } from 'lucide-react';
import { mainCountries } from '../lib/countries';
import { normalizeName } from '../lib/names';
import { useDataset } from '../hooks/useData';
import { cx } from '../lib/format';

interface Result {
  kind: 'country' | 'landmark';
  id: string;
  title: string;
  sub: string;
  href: string;
  icon: string;
}

export function useSearch(q: string, limit = 8): Result[] {
  const searching = normalizeName(q).length >= 2;
  const full = useDataset('landmarks', searching);
  const top = useDataset('landmarks-top');
  const landmarks = full.data ? full : top;
  return useMemo(() => {
    const n = normalizeName(q);
    if (n.length < 2) return [];
    const cs: Result[] = mainCountries
      .filter((c) => normalizeName(c.name).includes(n) || normalizeName(c.capital ?? '').startsWith(n))
      .sort((a, b) => Number(!normalizeName(a.name).startsWith(n)) - Number(!normalizeName(b.name).startsWith(n)))
      .slice(0, limit)
      .map((c) => ({ kind: 'country', id: c.iso2, title: c.name, sub: c.capital ? `Capital: ${c.capital} · ${c.continent}` : c.continent, href: `/country/${c.slug}`, icon: c.flag }));
    const ls: Result[] = (landmarks.data?.landmarks ?? [])
      .filter((l) => normalizeName(l.name).includes(n))
      .slice(0, limit)
      .map((l) => {
        const c = mainCountries.find((x) => x.iso2 === l.country);
        return { kind: 'landmark', id: l.id, title: l.name, sub: c ? `${c.flag} ${c.name}` : l.country, href: `/landmark/${l.id}`, icon: '' };
      });
    return [...cs, ...ls].slice(0, limit + 4);
  }, [q, landmarks.data, limit]);
}

export function GlobalSearch({ compact, autoFocus, className }: { compact?: boolean; autoFocus?: boolean; className?: string }) {
  const [open, setOpen] = useState(!compact);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const results = useSearch(q);
  const nav = useNavigate();
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) {
        setQ('');
        if (compact) setOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [compact]);

  const go = (r: Result) => {
    nav(r.href);
    setQ('');
    if (compact) setOpen(false);
  };

  if (compact && !open)
    return (
      <button className="chip" aria-label="Search destinations" onClick={() => { setOpen(true); setTimeout(() => input.current?.focus(), 0); }}>
        <Search className="h-4 w-4" />
      </button>
    );

  return (
    <div ref={wrap} className={cx('relative', compact ? 'w-[min(78vw,320px)]' : 'w-full', className)}>
      <div className={cx('flex items-center gap-3 rounded-full border border-line bg-white shadow-sm focus-within:border-burnt', compact ? 'px-3 py-1.5' : 'px-5 py-3.5')}>
        <Search className={cx('shrink-0 text-burnt', compact ? 'h-4 w-4' : 'h-5 w-5')} />
        <input
          ref={input}
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, results.length - 1));
            if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
            if (e.key === 'Enter' && results[active]) go(results[active]);
            if (e.key === 'Escape') {
              setQ('');
              if (compact) setOpen(false);
            }
          }}
          placeholder={compact ? 'Search…' : 'Search countries, cities or landmarks…'}
          aria-label="Search countries and landmarks"
          className={cx('w-full bg-transparent outline-none placeholder:text-muted', compact ? 'text-sm' : 'text-base')}
        />
        {compact && (
          <button aria-label="Close search" onClick={() => { setQ(''); setOpen(false); }}>
            <X className="h-4 w-4 text-muted" />
          </button>
        )}
      </div>
      {q.length >= 2 && (
        <ul role="listbox" className="absolute left-0 right-0 z-[1300] mt-2 max-h-96 overflow-y-auto rounded-2xl border border-line bg-white py-2 text-left shadow-[var(--shadow-lift)]">
          {results.length === 0 && <li className="px-4 py-3 text-sm text-muted">No destinations match “{q}”.</li>}
          {results.map((r, i) => (
            <li key={r.kind + r.id} role="option" aria-selected={i === active} onMouseEnter={() => setActive(i)} onClick={() => go(r)} className={cx('flex cursor-pointer items-center gap-3 px-4 py-2.5', i === active && 'bg-sand')}>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sand text-lg">{r.kind === 'country' ? r.icon || <Globe2 className="h-4 w-4" /> : <MapPin className="h-4 w-4 text-burnt" />}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-earth">{r.title}</span>
                <span className="block truncate text-xs text-muted">{r.kind === 'landmark' ? `Landmark · ${r.sub}` : r.sub}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
