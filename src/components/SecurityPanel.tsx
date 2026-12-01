import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ExternalLink, MapPinned, Quote, ShieldAlert, Info } from 'lucide-react';
import { getCountry } from '../lib/countries';
import { useDataset } from '../hooks/useData';
import { liveAdmin1, liveCountryNews, liveUkAdvice } from '../lib/live';
import { assessCountry, assessRegion, CLASS_META, sentencesMentioning, type RegionAssessment, type SecurityClass } from '../lib/security';
import { LEVEL_LABEL, htmlToLines, THREAT_KEYWORDS, type AdvisoryRecord } from '../lib/sources/advisories';
import { pointInFeature } from '../lib/geo';
import { RegionMap } from './maps';
import { Empty, ErrorState, Loading, Notice, ScoreRing, SourceLine } from './ui';
import { SecurityPill } from './cards';
import { cx, fmtDate, timeAgo } from '../lib/format';
import type { Article } from '../lib/types';

const PUB = { uk: 'UK Foreign, Commonwealth & Development Office', us: 'US Department of State', ca: 'Government of Canada' } as const;

const THREAT_ROWS: { id: string; label: string; keys: string[] }[] = [
  { id: 'crime', label: 'Crime', keys: ['Crime'] },
  { id: 'terror', label: 'Terrorism-related threats', keys: ['Terrorism'] },
  { id: 'kidnap', label: 'Kidnapping', keys: ['Kidnapping'] },
  { id: 'political', label: 'Political violence & armed conflict', keys: ['Political violence', 'Armed conflict', 'Communal violence'] },
  { id: 'unrest', label: 'Civil unrest', keys: ['Civil unrest'] },
  { id: 'nature', label: 'Natural disaster risks', keys: ['Natural hazards'] },
  { id: 'health', label: 'Health emergencies', keys: ['Health risks'] },
];

export function Legend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
      {(Object.keys(CLASS_META) as SecurityClass[]).map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm" style={{ background: CLASS_META[k].color }} />
          {CLASS_META[k].label}
        </span>
      ))}
    </div>
  );
}

function AdvisoryCards({ list }: { list: AdvisoryRecord[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {(['uk', 'us', 'ca'] as const).map((src) => {
        const a = list.find((x) => x.source === src);
        return (
          <div key={src} className="card p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">{PUB[src]}</p>
            {a ? (
              <>
                <div className="mt-2 flex items-center gap-2">
                  <SecurityPill cls={a.level === 1 ? 'green' : a.level === 2 ? 'yellow' : a.level === 3 ? 'orange' : a.level === 4 ? 'red' : 'grey'} />
                </div>
                <p className="mt-2 text-sm font-semibold">{a.label}</p>
                <p className="mt-1 text-xs text-muted">Updated {fmtDate(a.updated)}{a.hasRegional ? ' · includes regional advice' : ''}</p>
                <a href={a.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-burnt hover:underline">
                  Read the official advisory <ExternalLink className="h-3 w-3" />
                </a>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">No advisory from this publisher in the current snapshot.</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function featureName(f: GeoJSON.Feature): string {
  return String((f.properties as any)?.shapeName ?? (f.properties as any)?.name ?? 'Unknown');
}

export function SecurityPanel({ iso2 }: { iso2: string }) {
  const c = getCountry(iso2)!;
  const advisories = useDataset('advisories');
  const hazards = useDataset('hazards');
  const indicators = useDataset('indicators');
  const list: AdvisoryRecord[] = useMemo(() => {
    const a = advisories.data?.countries[iso2];
    return a ? ([a.uk, a.us, a.ca].filter(Boolean) as AdvisoryRecord[]) : [];
  }, [advisories.data, iso2]);
  const country = assessCountry(list);
  const ukSlug = advisories.data?.countries[iso2]?.uk?.slug;

  const admin = useQuery({ queryKey: ['admin1', c.iso3], queryFn: () => liveAdmin1(c.iso3), staleTime: Infinity, retry: 1 });
  const ukText = useQuery({ queryKey: ['uk-advice', ukSlug], queryFn: () => liveUkAdvice(ukSlug!), enabled: !!ukSlug, staleTime: 3600_000 });
  const secNews = useQuery({ queryKey: ['news', c.name, 'security'], queryFn: () => liveCountryNews(c.name, 'security'), staleTime: 1800_000, retry: 0 });
  const snapshotNews = useDataset('news');

  const [selected, setSelected] = useState<string | null>(null);

  const regions = useMemo(() => {
    const m = new Map<string, RegionAssessment>();
    for (const f of admin.data?.geojson.features ?? []) {
      const n = featureName(f);
      m.set(n, assessRegion(n, list));
    }
    return m;
  }, [admin.data, list]);

  const ukFull = useMemo(() => {
    const parts = ukText.data?.data.parts ?? [];
    // one entry per paragraph / list item, so quotes stay readable
    return parts
      .filter((p) => ['safety-and-security', 'regional-risks'].includes(p.slug))
      .flatMap((p) => htmlToLines(p.body))
      .join('\n');
  }, [ukText.data]);

  const homicide = indicators.data?.values[c.iso3]?.['VC.IHR.PSRC.P5'];
  const countryHazards = (hazards.data?.events ?? []).filter((h) => h.iso3.includes(c.iso3));

  const allNews: Article[] = useMemo(() => {
    const live = secNews.data?.data ?? [];
    const snap = (snapshotNews.data?.articles ?? []).filter((a) => a.country === iso2 || a.title.includes(c.name));
    const seen = new Set<string>();
    return [...live, ...snap].filter((a) => (seen.has(a.url) ? false : (seen.add(a.url), true)));
  }, [secNews.data, snapshotNews.data, iso2, c.name]);

  const sel = selected ? regions.get(selected) : null;
  const selFeature = selected ? admin.data?.geojson.features.find((f) => featureName(f) === selected) : undefined;
  const selHazards = selFeature ? countryHazards.filter((h) => h.lat != null && pointInFeature(h.lon, h.lat, selFeature)) : [];
  const selNews = selected ? allNews.filter((a) => new RegExp(`\\b${selected.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(a.title.replace(/niger delta/gi, ''))) : [];
  const ukSentences = selected && ukFull ? sentencesMentioning(ukFull, selected, 8) : [];

  const sortedRegions = [...regions.values()].sort((a, b) => (a.score ?? 999) - (b.score ?? 999));
  const counts = sortedRegions.reduce<Record<string, number>>((acc, r) => ((acc[r.cls] = (acc[r.cls] ?? 0) + 1), acc), {});

  if (advisories.isLoading) return <Loading label="Loading official advisories…" />;

  return (
    <div className="space-y-6">
      <div className="card flex flex-col gap-5 p-6 md:flex-row md:items-center">
        <ScoreRing score={country.score} size={96} stroke={9} />
        <div className="flex-1">
          <p className="eyebrow">Country security rating</p>
          <h3 className="mt-1 text-2xl font-semibold">
            {c.flag} {c.name}: {country.level ? LEVEL_LABEL[country.level] : 'Insufficient data'}
          </h3>
          <div className="mt-2">
            <SecurityPill cls={country.cls} />
          </div>
          <p className="mt-3 text-sm text-earth-soft">
            Classification uses the most cautious national level among the UK, US and Canadian advisories. Score = 70% × most cautious level + 30% × average of all publishers. No travel can be guaranteed safe.
          </p>
        </div>
      </div>

      {advisories.isError ? <ErrorState title="Advisories could not be loaded" message={(advisories.error as Error).message} onRetry={() => advisories.refetch()} /> : <AdvisoryCards list={list} />}
      <SourceLine source="Official advisories snapshot" href="https://www.gov.uk/foreign-travel-advice" updated={advisories.data?.fetchedAt} />

      <div className="grid gap-3 md:grid-cols-2">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Crime data (national)</p>
          {homicide ? (
            <p className="mt-2 text-sm">
              Intentional homicide rate: <strong>{homicide[0].toFixed(1)} per 100,000 people</strong> ({homicide[1]}, UNODC via World Bank).
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted">No national homicide statistic is published for this country in World Bank data.</p>
          )}
          <p className="mt-2 text-xs text-muted">Reliable state- or province-level crime statistics are not available from a free, open, global source, so none are shown for regions.</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Natural-hazard alerts (GDACS, past 30 days)</p>
          {countryHazards.length ? (
            <ul className="mt-2 space-y-1 text-sm">
              {countryHazards.slice(0, 5).map((h) => (
                <li key={h.id}>
                  <span className="font-semibold" style={{ color: h.alert === 'Red' ? '#B8322A' : h.alert === 'Orange' ? '#E07B2E' : '#3F8F4F' }}>
                    {h.alert}
                  </span>{' '}
                  <a className="hover:text-burnt" href={h.url} target="_blank" rel="noreferrer">
                    {h.name}
                  </a>{' '}
                  <span className="text-muted">· {fmtDate(h.from)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">{hazards.data ? 'No GDACS alerts for this country in the past 30 days.' : 'Hazard data unavailable.'}</p>
          )}
        </div>
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-2xl font-semibold">
              <MapPinned className="h-6 w-6 text-burnt" /> Regional security map
            </h3>
            {admin.data && (
              <p className="text-sm text-muted">
                {admin.data.meta.count} {admin.data.meta.name.toLowerCase()} units · click any region for its full profile
              </p>
            )}
          </div>
          <Legend />
        </div>
        {admin.isLoading ? (
          <div className="card">
            <Loading label="Loading regional boundaries…" />
          </div>
        ) : admin.isError ? (
          <ErrorState title="Regional boundaries are unavailable" message={`geoBoundaries could not be reached (${(admin.error as Error).message}). Country-level advice above still applies.`} onRetry={() => admin.refetch()} />
        ) : admin.data ? (
          <>
            <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
              <RegionMap
                geojson={admin.data.geojson}
                nameOf={featureName}
                colorFor={(n) => CLASS_META[regions.get(n)?.cls ?? 'grey'].color}
                tooltipFor={(n) => {
                  const r = regions.get(n);
                  return `<strong>${n}</strong><br/>${r ? `${CLASS_META[r.cls].label}${r.partial ? ' (parts)' : ''}${r.score != null ? ` · ${r.score}/100` : ''}` : ''}`;
                }}
                onSelect={setSelected}
                selected={selected}
              />
              <div className="card max-h-[460px] overflow-y-auto p-0">
                <div className="sticky top-0 border-b border-line bg-white px-4 py-3">
                  <p className="text-sm font-semibold">All {admin.data.meta.name.toLowerCase()} units</p>
                  <p className="text-xs text-muted">
                    {Object.entries(counts)
                      .map(([k, v]) => `${v} ${CLASS_META[k as SecurityClass].label.toLowerCase()}`)
                      .join(' · ')}
                  </p>
                </div>
                <ul>
                  {sortedRegions.map((r) => (
                    <li key={r.name}>
                      <button onClick={() => setSelected(r.name)} className={cx('flex w-full items-center justify-between gap-2 border-b border-line/70 px-4 py-2.5 text-left text-sm hover:bg-cream', selected === r.name && 'bg-sand')}>
                        <span className="flex items-center gap-2">
                          <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: CLASS_META[r.cls].color }} />
                          {r.name}
                        </span>
                        <span className="text-xs text-muted">{r.score ?? '—'}{r.partial ? ' · parts' : ''}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <SourceLine
              className="mt-2"
              source={`Boundaries: geoBoundaries gbOpen ADM1 (${admin.data.meta.source}, ${admin.data.meta.year}), ${admin.data.meta.licence}`}
              href="https://www.geoboundaries.org"
            />
          </>
        ) : null}
      </div>

      {sel && (
        <div className="card overflow-hidden" id="region-profile">
          <div className="flex flex-col gap-4 border-b border-line bg-sand/60 p-6 sm:flex-row sm:items-center">
            <ScoreRing score={sel.score} size={84} stroke={8} />
            <div className="flex-1">
              <p className="eyebrow">Regional security profile</p>
              <h3 className="text-2xl font-semibold">{sel.name}</h3>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <SecurityPill cls={sel.cls} partial={sel.partial} />
                {sel.partial && <span className="text-xs text-earth-soft">The most severe advice applies to part of this region; other parts carry a lower level.</span>}
              </div>
            </div>
          </div>
          <div className="grid gap-6 p-6 lg:grid-cols-2">
            <div>
              <h4 className="mb-2 flex items-center gap-2 font-semibold">
                <ShieldAlert className="h-4 w-4 text-burnt" /> Official travel advisories for this region
              </h4>
              {sel.verdicts.length === 0 && <p className="text-sm text-muted">No advisory data. This is not evidence that the region is safe.</p>}
              <ul className="space-y-3">
                {sel.verdicts.map((v) => (
                  <li key={v.source} className="rounded-xl border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{v.publisher}</span>
                      <SecurityPill cls={v.level === 1 ? 'green' : v.level === 2 ? 'yellow' : v.level === 3 ? 'orange' : 'red'} partial={v.partial} />
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {v.basis === 'named' ? 'This region is named in the advisory.' : 'Not named individually: the advisory’s country-wide level applies.'} Updated {fmtDate(v.updated)}.
                    </p>
                    {v.matches.map((m, i) => (
                      <blockquote key={i} className="mt-2 flex gap-2 rounded-lg bg-cream p-2 text-xs text-earth-soft">
                        <Quote className="h-3.5 w-3.5 shrink-0 text-amber" />
                        <span>{m.text}</span>
                      </blockquote>
                    ))}
                    <a href={v.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-burnt hover:underline">
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="mb-2 flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 text-burnt" /> Threat assessment
              </h4>
              <div className="overflow-hidden rounded-xl border border-line">
                <table className="w-full text-sm">
                  <tbody>
                    {THREAT_ROWS.map((t) => {
                      const named = sel.threats.some((x) => t.keys.includes(x));
                      const inUk = ukSentences.some((s) => t.keys.some((k) => THREAT_KEYWORDS[k]?.test(s)));
                      const hz = t.id === 'nature' && selHazards.length > 0;
                      const status = named || hz ? 'named' : inUk ? 'mentioned' : 'none';
                      return (
                        <tr key={t.id} className="border-b border-line/70 last:border-0">
                          <td className="p-2.5 font-medium">{t.label}</td>
                          <td className="p-2.5 text-xs">
                            {status === 'named' && <span className="font-semibold text-sec-red">{hz ? `${selHazards.length} GDACS alert(s) inside this region` : 'Cited in an official advisory for this region'}</span>}
                            {status === 'mentioned' && <span className="font-semibold text-sec-orange">Mentioned with this region in UK FCDO advice</span>}
                            {status === 'none' && <span className="text-muted">Not cited for this region in available sources (not evidence of absence)</span>}
                          </td>
                        </tr>
                      );
                    })}
                    <tr>
                      <td className="p-2.5 font-medium">Transportation disruptions</td>
                      <td className="p-2.5 text-xs">
                        {selNews.some((a) => /road|flight|airport|rail|strike|bridge|highway|transport/i.test(a.title)) ? (
                          <span className="font-semibold text-sec-orange">Recent news mentions transport issues (see below)</span>
                        ) : (
                          <span className="text-muted">No transport disruption found in recent headlines naming this region</span>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-2 flex gap-1.5 text-xs text-muted">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Kidnapping and crime counts per region are not published as open data; this table reports what official advisories and alerts state.
              </p>
            </div>
          </div>
          {ukSentences.length > 0 && (
            <div className="border-t border-line p-6">
              <h4 className="mb-2 font-semibold">What the UK FCDO says about {sel.name}</h4>
              <ul className="space-y-2 text-sm text-earth-soft">
                {ukSentences.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber" />
                    {s}
                  </li>
                ))}
              </ul>
              <SourceLine className="mt-2" source="GOV.UK foreign travel advice (OGL v3.0)" href={`https://www.gov.uk/foreign-travel-advice/${ukSlug}`} updated={ukText.data?.data.updated} stale={ukText.data?.stale} />
            </div>
          )}
          <div className="border-t border-line p-6">
            <h4 className="mb-2 font-semibold">Recent security developments mentioning {sel.name}</h4>
            {secNews.isLoading ? (
              <Loading label="Searching recent news…" className="py-4" />
            ) : selNews.length ? (
              <ul className="space-y-2 text-sm">
                {selNews.slice(0, 8).map((a) => (
                  <li key={a.url}>
                    <a href={a.url} target="_blank" rel="noreferrer" className="font-medium hover:text-burnt">
                      {a.title}
                    </a>{' '}
                    <span className="text-xs text-muted">
                      · {a.publisher} · {timeAgo(a.date)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">{secNews.isError ? 'Live news search is temporarily unavailable.' : 'No headlines naming this region in the past 7 days of security news coverage.'}</p>
            )}
            <p className="mt-2 text-xs text-muted">Headlines are matched by region name from GDELT news monitoring and are unverified reports, not official assessments.</p>
          </div>
        </div>
      )}
      {!sel && admin.data && <Notice>Select a region on the map or in the list to see its full security profile.</Notice>}
      {list.length === 0 && !advisories.isLoading && <Empty title="No official advisory data for this destination" message="Without advisories this platform cannot rate security. This is not evidence that the destination is safe." />}
    </div>
  );
}
