import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Flame } from 'lucide-react';
import { PageHeader, Container, Tabs, Loading, ErrorState, Empty, SourceLine, Notice } from '../components/ui';
import { NewsItem } from '../components/cards';
import { CountryPicker } from '../components/CountryPicker';
import { NewsPanel } from '../components/NewsPanel';
import { useDataset } from '../hooks/useData';
import { NEWS_CATEGORIES } from '../lib/catalog';
import { getCountry } from '../lib/countries';
import { normalizeName } from '../lib/names';

const STOP = new Set('the a an and or of to in on for with at by from as is are was were be has have had after over new says said will its it this that into amid about than more not who what why how up out off his her their they we you he she us uk'.split(' '));

export default function News() {
  const news = useDataset('news');
  const [params, setParams] = useSearchParams();
  const country = params.get('country');
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(30);

  const list = useMemo(() => {
    const n = normalizeName(q);
    return (news.data?.articles ?? []).filter((a) => (cat === 'all' || a.categories.includes(cat)) && (!n || normalizeName(`${a.title} ${a.summary ?? ''}`).includes(n)));
  }, [news.data, cat, q]);

  // Trending terms: most frequent meaningful words in recent headlines (simple count)
  const trending = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of (news.data?.articles ?? []).slice(0, 400)) {
      const words = new Set(a.title.split(/[^A-Za-z'-]+/).filter((w) => w.length > 3 && /^[A-Z]/.test(w) && !STOP.has(w.toLowerCase())));
      for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [news.data]);

  return (
    <>
      <PageHeader eyebrow="Live global news" title="What’s happening around the world" intro="International headlines from the GDELT Project and reputable publisher RSS feeds, sorted by category, with a dedicated live feed for every country." />
      <Container className="py-8">
        <div className="mb-6 grid gap-4 md:grid-cols-[320px_1fr] md:items-end">
          <CountryPicker label="Country news feed" value={country} allowClear placeholder="All countries (global)" onChange={(v) => setParams(v ? { country: v } : {}, { replace: true })} />
          {!country && (
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input className="input pl-10" placeholder="Search headlines" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search headlines" />
            </div>
          )}
        </div>

        {country ? (
          <>
            <h2 className="mb-4 text-2xl font-semibold">
              {getCountry(country)?.flag} {getCountry(country)?.name}: live news
            </h2>
            <NewsPanel key={country} iso2={country} />
          </>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
            <div>
              <Tabs className="mb-4" value={cat} onChange={(v) => { setCat(v); setLimit(30); }} tabs={[{ id: 'all', label: 'All' }, ...NEWS_CATEGORIES.map((n) => ({ id: n.id, label: n.label }))]} />
              {news.isLoading ? (
                <Loading label="Loading headlines…" />
              ) : news.isError ? (
                <ErrorState title="News is temporarily unavailable" message={(news.error as Error).message} onRetry={() => news.refetch()} />
              ) : list.length === 0 ? (
                <Empty title="No headlines in this category" message="Try another category or clear the search." />
              ) : (
                <>
                  <div className="card px-5">
                    {list.slice(0, limit).map((a) => (
                      <NewsItem key={a.url} a={a} />
                    ))}
                  </div>
                  {limit < list.length && (
                    <div className="mt-6 text-center">
                      <button className="btn-ghost" onClick={() => setLimit((l) => l + 30)}>
                        Load more headlines
                      </button>
                    </div>
                  )}
                </>
              )}
              <SourceLine className="mt-3" source="GDELT Project & publisher RSS feeds (headlines and links only)" href="https://www.gdeltproject.org" updated={news.data?.fetchedAt} />
              {news.data && Date.now() - Date.parse(news.data.fetchedAt) > 12 * 3600_000 && <Notice tone="stale" className="mt-3">These headlines are more than 12 hours old because the news refresh has not run recently.</Notice>}
            </div>
            <aside className="space-y-4">
              <div className="card p-5">
                <p className="mb-3 flex items-center gap-2 font-semibold">
                  <Flame className="h-4 w-4 text-burnt" /> Trending in headlines
                </p>
                <div className="flex flex-wrap gap-2">
                  {trending.map(([w, n]) => (
                    <button key={w} className="chip" onClick={() => setQ(w)}>
                      {w} <span className="text-xs text-muted">{n}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-xs text-muted">Most frequent proper nouns in the latest 400 headlines.</p>
              </div>
              <div className="card p-5 text-sm text-earth-soft">
                <p className="mb-2 font-semibold text-earth">About this news</p>
                Headlines link to the original publishers. Categories are assigned by keyword rules and may occasionally be imperfect. News is refreshed every few hours by an automated job; country feeds search GDELT live.
              </div>
            </aside>
          </div>
        )}
      </Container>
    </>
  );
}
