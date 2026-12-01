import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { liveCountryNews } from '../lib/live';
import { NEWS_CATEGORIES } from '../lib/catalog';
import { getCountry } from '../lib/countries';
import { useDataset } from '../hooks/useData';
import { NewsItem } from './cards';
import { Empty, Loading, Notice, SourceLine, Tabs } from './ui';

/** Country news feed: live GDELT search with fallback to the latest snapshot */
export function NewsPanel({ iso2 }: { iso2: string }) {
  const c = getCountry(iso2)!;
  const [cat, setCat] = useState<string>('all');
  const live = useQuery({
    queryKey: ['news', c.name, cat],
    queryFn: () => liveCountryNews(c.name, cat === 'all' ? undefined : cat),
    staleTime: 30 * 60_000,
    retry: 0,
  });
  const snap = useDataset('news');
  const fallback = useMemo(() => {
    const re = new RegExp(`\\b${c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    return (snap.data?.articles ?? []).filter((a) => (a.country === iso2 || re.test(`${a.title} ${a.summary ?? ''}`)) && (cat === 'all' || a.categories.includes(cat)));
  }, [snap.data, c.name, iso2, cat]);

  const usingFallback = live.isError || (!live.isLoading && !live.data);
  const items = usingFallback ? fallback : live.data?.data ?? [];

  return (
    <div>
      <Tabs tabs={[{ id: 'all', label: 'All' }, ...NEWS_CATEGORIES.map((n) => ({ id: n.id, label: n.label }))]} value={cat} onChange={setCat} className="mb-4" />
      {live.isLoading && <Loading label="Searching the past week of global news coverage… (GDELT allows one search every 5 seconds)" />}
      {usingFallback && !live.isLoading && (
        <Notice tone="stale" className="mb-3">
          Live news search is temporarily unavailable ({(live.error as Error)?.message ?? 'no response'}). Showing matching stories from the latest saved snapshot instead.{' '}
          <button className="inline-flex items-center gap-1 font-semibold text-burnt" onClick={() => live.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </Notice>
      )}
      {live.data?.stale && <Notice tone="stale" className="mb-3">Showing news saved {new Date(live.data.fetchedAt).toLocaleString()}; the live refresh failed.</Notice>}
      {!live.isLoading && items.length === 0 ? (
        <Empty title="No recent articles found" message={`No ${cat === 'all' ? '' : NEWS_CATEGORIES.find((n) => n.id === cat)?.label.toLowerCase() + ' '}coverage mentioning ${c.name} was found for this period.`} />
      ) : (
        <div className="card px-5">
          {items.slice(0, 30).map((a) => (
            <NewsItem key={a.url} a={a} />
          ))}
        </div>
      )}
      <SourceLine
        className="mt-3"
        source={usingFallback ? 'Saved snapshot of GDELT & publisher RSS feeds' : 'GDELT Project DOC 2.0 API (past 7 days)'}
        href="https://www.gdeltproject.org"
        updated={usingFallback ? snap.data?.fetchedAt : live.data?.fetchedAt}
        stale={live.data?.stale}
      />
      <p className="mt-1 text-xs text-muted">Headlines link to the original publishers. Category filters are keyword-based. GDELT does not provide article summaries.</p>
    </div>
  );
}
