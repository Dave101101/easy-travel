import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LayoutGrid, List, Search } from 'lucide-react';
import { PageHeader, Container, CardGridSkeleton, Empty, ScoreRing, Tabs, Notice } from '../components/ui';
import { CountryCard, SecurityPill } from '../components/cards';
import { Link } from 'react-router-dom';
import { useAllScores, useDataset } from '../hooks/useData';
import { CONTINENTS, mainCountries } from '../lib/countries';
import { normalizeName } from '../lib/names';
import { countryCovers } from '../lib/guides';
import { advisoryList, priceLevel } from '../lib/scoring';
import { assessCountry } from '../lib/security';
import { decodeRequirement, VISA_META } from '../lib/visa';
import { cx } from '../lib/format';

type Sort = 'name' | 'score' | 'security' | 'affordability' | 'visa';

export default function Countries() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const continent = params.get('continent') ?? 'All';
  const sort = (params.get('sort') as Sort) ?? 'name';
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const { scores, loading, data, passport, errors } = useAllScores();
  const landmarks = useDataset('landmarks-top');
  const covers = useMemo(() => countryCovers(landmarks.data?.landmarks ?? []), [landmarks.data]);

  const setParam = (k: string, v: string) => {
    const n = new URLSearchParams(params);
    n.set(k, v);
    setParams(n, { replace: true });
  };

  const list = useMemo(() => {
    const n = normalizeName(q);
    const cat = (iso: string, id: string) => scores.get(iso)?.categories.find((c) => c.id === id)?.score ?? -1;
    return mainCountries
      .filter((c) => (continent === 'All' || c.continent === continent) && (!n || normalizeName(c.name).includes(n) || normalizeName(c.capital ?? '').includes(n)))
      .sort((a, b) => {
        if (sort === 'name') return a.name.localeCompare(b.name);
        if (sort === 'score') return (scores.get(b.iso2)?.overall ?? -1) - (scores.get(a.iso2)?.overall ?? -1);
        return cat(b.iso2, sort) - cat(a.iso2, sort);
      });
  }, [q, continent, sort, scores]);

  return (
    <>
      <PageHeader eyebrow="Country explorer" title="Explore every country" intro="Profiles for every country and major territory: key facts, costs, climate, attractions, security, visas and live news." />
      <Container className="py-8">
        <div className="mb-6 flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by country or capital" className="input pl-10" aria-label="Filter countries" />
            </div>
            <select value={sort} onChange={(e) => setParam('sort', e.target.value)} className="input sm:w-56" aria-label="Sort by">
              <option value="name">Sort: A–Z</option>
              <option value="score">Sort: Overall score</option>
              <option value="security">Sort: Security</option>
              <option value="affordability">Sort: Affordability</option>
              <option value="visa">Sort: Visa access</option>
            </select>
            <div className="flex gap-1">
              <button aria-label="Grid view" onClick={() => setView('grid')} className={view === 'grid' ? 'chip-active' : 'chip'}>
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button aria-label="List view" onClick={() => setView('list')} className={view === 'list' ? 'chip-active' : 'chip'}>
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
          <Tabs tabs={['All', ...CONTINENTS].map((c) => ({ id: c, label: c }))} value={continent} onChange={(v) => setParam('continent', v)} />
        </div>
        {errors.length > 0 && <Notice tone="warn" className="mb-4">Some datasets could not be loaded, so some scores may be missing: {errors.join('; ')}</Notice>}
        <p className="mb-4 text-sm text-muted">{list.length} destinations</p>
        {loading ? (
          <CardGridSkeleton n={8} />
        ) : list.length === 0 ? (
          <Empty title="No countries match your filters" />
        ) : view === 'grid' ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {list.map((c, i) => (
              <CountryCard key={c.iso2} iso2={c.iso2} image={covers.get(c.iso2)} score={scores.get(c.iso2)} index={i % 8} />
            ))}
          </div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-sand text-left text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="p-3">Country</th>
                  <th className="p-3">Score</th>
                  <th className="p-3">Advisory</th>
                  <th className="p-3">Prices vs US</th>
                  <th className="p-3">Visa ({passport})</th>
                </tr>
              </thead>
              <tbody>
                {list.map((c) => {
                  const s = scores.get(c.iso2);
                  const sec = assessCountry(advisoryList(data, c.iso2));
                  const pl = priceLevel(data, c.iso3);
                  const v = data.visa?.passports[passport] ? decodeRequirement(data.visa.passports[passport][data.visa.destinations.indexOf(c.iso2)]) : null;
                  return (
                    <tr key={c.iso2} className="border-t border-line hover:bg-cream">
                      <td className="p-3">
                        <Link to={`/country/${c.slug}`} className="flex items-center gap-2 font-semibold hover:text-burnt">
                          <span className="text-xl">{c.flag}</span> {c.name}
                        </Link>
                      </td>
                      <td className="p-3">
                        <ScoreRing score={s?.overall ?? null} size={38} stroke={4} />
                      </td>
                      <td className="p-3">
                        <SecurityPill cls={sec.cls} />
                      </td>
                      <td className="p-3">{pl ? `${Math.round(pl.value * 100)}%` : '—'}</td>
                      <td className={cx('p-3')}>{v ? VISA_META[v.type].label : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Container>
    </>
  );
}
