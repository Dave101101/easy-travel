import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe2, ShieldAlert, TrendingUp, Landmark as LandmarkIcon, ArrowRight, MapPinned } from 'lucide-react';
import { PageHeader, Container, Tabs, ScoreRing, Notice, SourceLine } from '../components/ui';
import { WorldMap } from '../components/maps';
import { useAllScores, useDataset } from '../hooks/useData';
import { getCountry } from '../lib/countries';
import { scoreColor, advisoryList } from '../lib/scoring';
import { assessCountry, CLASS_META } from '../lib/security';
import { SecurityPill } from '../components/cards';
import { LANDMARK_CATEGORIES } from '../lib/catalog';
import { fmtCompact } from '../lib/format';

type Mode = 'score' | 'security' | 'trending' | 'landmarks';

export default function WorldMapPage() {
  const [mode, setMode] = useState<Mode>('score');
  const [selected, setSelected] = useState<string | null>(null);
  const [lmCat, setLmCat] = useState('all');
  const { scores, data, loading } = useAllScores();
  const trending = useDataset('trending');
  const landmarks = useDataset('landmarks');
  const nav = useNavigate();

  const trendMap = useMemo(() => new Map((trending.data?.countries ?? []).map((t) => [t.iso2, t])), [trending.data]);
  const sec = useMemo(() => {
    const m = new Map<string, ReturnType<typeof assessCountry>>();
    for (const iso of Object.keys(data.advisories?.countries ?? {})) m.set(iso, assessCountry(advisoryList(data, iso)));
    return m;
  }, [data]);

  const colorFor = useCallback(
    (iso: string | null) => {
      if (!iso) return '#d9cfc3';
      if (mode === 'score' || mode === 'landmarks') return mode === 'landmarks' ? '#efe4d6' : scoreColor(scores.get(iso)?.overall);
      if (mode === 'security') return CLASS_META[sec.get(iso)?.cls ?? 'grey'].color;
      const t = trendMap.get(iso);
      if (!t || !t.previousViews) return '#e3d9cd';
      const g = t.views / t.previousViews;
      return g >= 1.5 ? '#C65D32' : g >= 1.15 ? '#D97745' : g >= 0.95 ? '#F2B66D' : '#f6dcbc';
    },
    [mode, scores, sec, trendMap],
  );

  const tooltipFor = useCallback(
    (iso: string | null, name: string) => {
      const c = getCountry(iso);
      if (!c) return name;
      if (mode === 'security') return `<strong>${c.flag} ${c.name}</strong><br/>${CLASS_META[sec.get(c.iso2)?.cls ?? 'grey'].label}`;
      if (mode === 'trending') {
        const t = trendMap.get(c.iso2);
        return `<strong>${c.flag} ${c.name}</strong><br/>${t ? `${fmtCompact(t.views)} Wikipedia views (${t.previousViews ? `${Math.round((t.views / t.previousViews - 1) * 100)}%` : 'new'})` : 'Not in the top-read list'}`;
      }
      const s = scores.get(c.iso2)?.overall;
      return `<strong>${c.flag} ${c.name}</strong><br/>Score: ${s ?? 'insufficient data'}`;
    },
    [mode, scores, sec, trendMap],
  );

  const markers = useMemo(() => {
    if (mode !== 'landmarks') return undefined;
    return (landmarks.data?.landmarks ?? [])
      .filter((l) => lmCat === 'all' || l.category === lmCat)
      .slice(0, 600)
      .map((l) => ({ id: l.id, lat: l.lat, lon: l.lon, label: `${l.name} (${getCountry(l.country)?.name ?? ''})`, color: l.heritage ? '#4A3025' : '#C65D32', onClick: () => nav(`/landmark/${l.id}`) }));
  }, [mode, landmarks.data, lmCat, nav]);

  const c = getCountry(selected);
  const s = c ? scores.get(c.iso2) : null;
  const cs = c ? sec.get(c.iso2) : null;

  return (
    <>
      <PageHeader eyebrow="Interactive world map" title="Explore the world" intro="Switch between destination scores, official security levels, trending interest and landmarks. Select a country for its summary, then open its full profile or regional map." />
      <Container className="py-6">
        <Tabs
          className="mb-4"
          value={mode}
          onChange={setMode}
          tabs={[
            { id: 'score', label: <span className="flex items-center gap-1.5"><Globe2 className="h-4 w-4" /> Destination score</span> },
            { id: 'security', label: <span className="flex items-center gap-1.5"><ShieldAlert className="h-4 w-4" /> Security levels</span> },
            { id: 'trending', label: <span className="flex items-center gap-1.5"><TrendingUp className="h-4 w-4" /> Trending</span> },
            { id: 'landmarks', label: <span className="flex items-center gap-1.5"><LandmarkIcon className="h-4 w-4" /> Landmarks</span> },
          ]}
        />
        {mode === 'landmarks' && (
          <Tabs className="mb-4" value={lmCat} onChange={setLmCat} tabs={[{ id: 'all', label: 'All' }, ...LANDMARK_CATEGORIES.map((l) => ({ id: l.id, label: l.label }))]} />
        )}
        {mode === 'trending' && !trending.data && <Notice tone="stale" className="mb-4">Trending data has not been generated yet; countries are shown in neutral colours.</Notice>}
        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          <WorldMap colorFor={colorFor} tooltipFor={tooltipFor} onSelect={setSelected} selected={selected} markers={markers} height="h-[560px]" />
          <aside className="card p-5">
            {c ? (
              <div>
                <div className="text-5xl">{c.flag}</div>
                <h2 className="mt-2 text-2xl font-semibold">{c.name}</h2>
                <p className="text-sm text-muted">
                  {c.capital ? `${c.capital} · ` : ''}
                  {c.continent}
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <ScoreRing score={loading ? null : s?.overall ?? null} size={64} />
                  <div className="text-sm">
                    <p className="font-semibold">Overall score</p>
                    <p className="text-muted">{s?.confidenceLabel ?? '—'} confidence</p>
                  </div>
                </div>
                <div className="mt-4">{cs && <SecurityPill cls={cs.cls} />}</div>
                <ul className="mt-4 space-y-1 text-sm">
                  {s?.categories.slice(0, 6).map((k) => (
                    <li key={k.id} className="flex justify-between">
                      <span className="text-earth-soft">{k.label}</span>
                      <span className="font-semibold">{k.score ?? '—'}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex flex-col gap-2">
                  <Link to={`/country/${c.slug}`} className="btn-primary">
                    Open country profile <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link to={`/security/${c.slug}`} className="btn-ghost">
                    <MapPinned className="h-4 w-4" /> States & provinces
                  </Link>
                  <Link to={`/country/${c.slug}/attractions`} className="btn-ghost">
                    <LandmarkIcon className="h-4 w-4" /> Landmarks
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center py-10 text-center text-earth-soft">
                <Globe2 className="h-10 w-10 text-amber" />
                <p className="mt-3 font-semibold text-earth">Select a country</p>
                <p className="mt-1 text-sm">Tap or click any country on the map to see its summary.</p>
              </div>
            )}
          </aside>
        </div>
        <SourceLine className="mt-3" source="Natural Earth boundaries via world-atlas (public domain) · OpenStreetMap tiles" href="https://www.naturalearthdata.com" />
      </Container>
    </>
  );
}
