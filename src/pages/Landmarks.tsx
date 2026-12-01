import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PageHeader, Container, Tabs, CardGridSkeleton, ErrorState, Empty, SourceLine } from '../components/ui';
import { LandmarkCard } from '../components/cards';
import { CountryPicker } from '../components/CountryPicker';
import { useDataset } from '../hooks/useData';
import { LANDMARK_CATEGORIES } from '../lib/catalog';
import { normalizeName } from '../lib/names';
import { CONTINENTS, getCountry } from '../lib/countries';

const PAGE = 24;

export default function Landmarks() {
  const lm = useDataset('landmarks');
  const [params, setParams] = useSearchParams();
  const cat = params.get('category') ?? 'all';
  const country = params.get('country');
  const continent = params.get('continent') ?? 'All';
  const [q, setQ] = useState('');
  const [heritage, setHeritage] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const set = (k: string, v: string | null) => {
    const n = new URLSearchParams(params);
    if (v) n.set(k, v);
    else n.delete(k);
    setParams(n, { replace: true });
    setLimit(PAGE);
  };

  const list = useMemo(() => {
    const n = normalizeName(q);
    return (lm.data?.landmarks ?? []).filter(
      (l) =>
        (cat === 'all' || l.category === cat) &&
        (!country || l.country === country) &&
        (continent === 'All' || getCountry(l.country)?.continent === continent) &&
        (!heritage || l.heritage) &&
        (!n || normalizeName(l.name).includes(n) || normalizeName(l.description).includes(n)),
    );
  }, [lm.data, cat, country, continent, q, heritage]);

  return (
    <>
      <PageHeader eyebrow="Landmarks & attractions" title="Discover the world’s landmarks" intro="A directory of historic sites, natural wonders, museums, religious landmarks and more, built from Wikidata with photographs from Wikimedia Commons." />
      <Container className="py-8">
        <div className="mb-5 grid gap-3 md:grid-cols-[1fr_260px_200px]">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input pl-10" placeholder="Search landmarks" value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} aria-label="Search landmarks" />
          </div>
          <CountryPicker value={country} onChange={(v) => set('country', v)} placeholder="Any country" allowClear />
          <select className="input" value={continent} onChange={(e) => set('continent', e.target.value === 'All' ? null : e.target.value)} aria-label="Continent">
            <option value="All">All continents</option>
            {CONTINENTS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <Tabs className="mb-3" value={cat} onChange={(v) => set('category', v === 'all' ? null : v)} tabs={[{ id: 'all', label: 'All categories' }, ...LANDMARK_CATEGORIES.map((c) => ({ id: c.id, label: c.label }))]} />
        <label className="mb-5 inline-flex items-center gap-2 text-sm text-earth-soft">
          <input type="checkbox" checked={heritage} onChange={(e) => setHeritage(e.target.checked)} className="h-4 w-4 accent-[#C65D32]" /> UNESCO World Heritage only
        </label>
        {lm.isLoading ? (
          <CardGridSkeleton n={8} />
        ) : lm.isError ? (
          <ErrorState title="The landmark directory is unavailable" message={(lm.error as Error).message} onRetry={() => lm.refetch()} />
        ) : list.length === 0 ? (
          <Empty title="No landmarks match your filters" message="Try another category or clear the country filter." />
        ) : (
          <>
            <p className="mb-4 text-sm text-muted">{list.length.toLocaleString('en-GB')} landmarks, most documented first</p>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {list.slice(0, limit).map((l, i) => (
                <LandmarkCard key={l.id} l={l} index={i % PAGE} />
              ))}
            </div>
            {limit < list.length && (
              <div className="mt-8 text-center">
                <button className="btn-ghost" onClick={() => setLimit((x) => x + PAGE)}>
                  Show more ({list.length - limit} remaining)
                </button>
              </div>
            )}
          </>
        )}
        <SourceLine className="mt-6" source="Wikidata (CC0) · images from Wikimedia Commons (individual licences shown on each landmark page)" href="https://www.wikidata.org" updated={lm.data?.fetchedAt} />
      </Container>
    </>
  );
}
