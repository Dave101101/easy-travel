import { useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CalendarCheck, Clock, Globe, MapPin, Ticket, Landmark as LandmarkIcon, History } from 'lucide-react';
import { useDataset } from '../hooks/useData';
import { getCountry } from '../lib/countries';
import { commonsImage, liveEntityFacts, liveImageCredit, liveWikiSummary } from '../lib/live';
import { LANDMARK_CATEGORY_BY_ID } from '../lib/catalog';
import { haversine } from '../lib/geo';
import { bestMonths } from '../lib/climate';
import { Container, Img, Loading, Empty, MoreLink, SourceLine, Skeleton, ExtLink } from '../components/ui';
import { LandmarkCard, LandmarkFav } from '../components/cards';
import { PointMap } from '../components/maps';
import { fmtNumber } from '../lib/format';

export default function LandmarkDetail() {
  const { id } = useParams();
  const lm = useDataset('landmarks');
  const climate = useDataset('climate');
  const l = lm.data?.landmarks.find((x) => x.id === id);
  const c = getCountry(l?.country);
  const facts = useQuery({ queryKey: ['facts', id], queryFn: () => liveEntityFacts(id!), enabled: !!id, staleTime: 3600_000 });
  const wiki = useQuery({ queryKey: ['wiki', l?.article], queryFn: () => liveWikiSummary(l!.article!), enabled: !!l?.article, staleTime: 3600_000 });
  const credit = useQuery({ queryKey: ['credit', l?.image], queryFn: () => liveImageCredit(l!.image!), enabled: !!l?.image, staleTime: Infinity });

  useEffect(() => {
    if (l) document.title = `${l.name} · Easy Travel`;
  }, [l]);

  const nearby = useMemo(() => {
    if (!l || !lm.data) return [];
    return lm.data.landmarks
      .filter((x) => x.id !== l.id)
      .map((x) => ({ x, d: haversine(l.lat, l.lon, x.lat, x.lon) }))
      .filter((n) => n.d < 150)
      .sort((a, b) => a.d - b.d)
      .slice(0, 8);
  }, [l, lm.data]);
  const nearbyPoints = useMemo(() => nearby.slice(0, 6).map((n) => ({ lat: n.x.lat, lon: n.x.lon, label: n.x.name })), [nearby]);

  if (lm.isLoading) return <Loading label="Loading landmark…" className="py-32" />;
  if (!l)
    return (
      <Container className="py-20">
        <Empty title="Landmark not found" message="It may not be part of the current directory snapshot.">
          <MoreLink to="/landmarks">Browse landmarks</MoreLink>
        </Empty>
      </Container>
    );

  const cat = LANDMARK_CATEGORY_BY_ID.get(l.category);
  const cl = climate.data?.countries[l.country];
  const best = cl ? bestMonths(cl.months) : null;

  return (
    <>
      <div className="relative isolate h-[56vh] min-h-[360px] overflow-hidden bg-earth">
        <Img src={commonsImage(l.image, 1600)} alt={l.name} className="absolute inset-0 -z-10 h-full w-full" quiet />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-earth via-earth/30 to-transparent" />
        <Container className="flex h-full flex-col justify-between py-6 text-white">
          <Link to="/landmarks" className="inline-flex items-center gap-1.5 self-start rounded-full bg-earth/40 px-3 py-1.5 text-sm backdrop-blur hover:bg-earth/60">
            <ArrowLeft className="h-4 w-4" /> Landmarks
          </Link>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber">{cat?.label}</p>
            <h1 className="mt-2 text-4xl font-semibold sm:text-6xl">{l.name}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-white/85">
              <MapPin className="h-4 w-4" />
              {c && (
                <Link to={`/country/${c.slug}`} className="hover:underline">
                  {c.flag} {c.name}
                </Link>
              )}
              {l.heritage && <span className="ml-2 rounded-full bg-amber px-2.5 py-0.5 text-xs font-semibold text-earth">UNESCO World Heritage</span>}
            </p>
          </div>
        </Container>
      </div>
      <Container className="py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span>
            {l.image ? (
              credit.data ? (
                <>
                  Photo: {credit.data.data.artist} · {credit.data.data.licence} ·{' '}
                  <a href={credit.data.data.page} target="_blank" rel="noreferrer" className="underline">
                    Wikimedia Commons
                  </a>
                </>
              ) : (
                'Photo: Wikimedia Commons'
              )
            ) : (
              'No freely licensed photograph is recorded for this landmark.'
            )}
          </span>
          <LandmarkFav id={l.id} name={l.name} />
        </div>

        <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-6">
            <div className="card p-6">
              <h2 className="mb-2 flex items-center gap-2 text-xl font-semibold">
                <History className="h-5 w-5 text-burnt" /> Description & historical background
              </h2>
              {l.description && <p className="mb-3 font-semibold capitalize-first text-earth">{l.description}</p>}
              {l.article ? (
                wiki.isLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-4" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                ) : wiki.data?.data ? (
                  <>
                    <p className="leading-relaxed text-earth-soft">{wiki.data.data.extract}</p>
                    <SourceLine className="mt-2" source={`Wikipedia: “${wiki.data.data.title}” (CC BY-SA 4.0)`} href={wiki.data.data.url} stale={wiki.data.stale} />
                  </>
                ) : (
                  <p className="text-sm text-muted">The encyclopaedia summary could not be loaded right now.</p>
                )
              ) : (
                <p className="text-sm text-muted">No English Wikipedia article exists for this landmark.</p>
              )}
            </div>
            <div>
              <h2 className="mb-3 text-xl font-semibold">Map location</h2>
              <PointMap lat={l.lat} lon={l.lon} label={l.name} nearby={nearbyPoints} />
              <p className="mt-2 text-xs text-muted">
                {l.lat.toFixed(4)}, {l.lon.toFixed(4)} ·{' '}
                <a className="underline" href={`https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lon}#map=14/${l.lat}/${l.lon}`} target="_blank" rel="noreferrer">
                  Open in OpenStreetMap
                </a>
              </p>
            </div>
          </div>
          <aside className="space-y-4">
            <div className="card divide-y divide-line">
              <div className="flex gap-3 p-4">
                <Clock className="mt-0.5 h-5 w-5 text-burnt" />
                <div>
                  <p className="text-sm font-semibold">Opening hours</p>
                  {facts.isLoading ? <Skeleton className="mt-1 h-4 w-32" /> : facts.data?.data.openingHours.length ? <p className="text-sm text-earth-soft">{facts.data.data.openingHours.join('; ')}</p> : <p className="text-sm text-muted">Not available in open data. Check the official website.</p>}
                </div>
              </div>
              <div className="flex gap-3 p-4">
                <Ticket className="mt-0.5 h-5 w-5 text-burnt" />
                <div>
                  <p className="text-sm font-semibold">Entry fees</p>
                  {facts.isLoading ? (
                    <Skeleton className="mt-1 h-4 w-32" />
                  ) : facts.data?.data.fees.length ? (
                    <p className="text-sm text-earth-soft">{facts.data.data.fees.map((f) => `${fmtNumber(f.amount, 2)} ${f.unit}`).join(' · ')} (as recorded in Wikidata)</p>
                  ) : (
                    <p className="text-sm text-muted">Not recorded in open data.</p>
                  )}
                </div>
              </div>
              <div className="flex gap-3 p-4">
                <CalendarCheck className="mt-0.5 h-5 w-5 text-burnt" />
                <div>
                  <p className="text-sm font-semibold">Best time to visit</p>
                  <p className="text-sm text-earth-soft">{best ? `${best.label} (climate at ${cl!.place})` : 'Climate data unavailable'}</p>
                </div>
              </div>
              {facts.data?.data.inception && (
                <div className="flex gap-3 p-4">
                  <LandmarkIcon className="mt-0.5 h-5 w-5 text-burnt" />
                  <div>
                    <p className="text-sm font-semibold">Established / built</p>
                    <p className="text-sm text-earth-soft">{facts.data.data.inception.startsWith('-') ? `${facts.data.data.inception.slice(1)} BCE` : facts.data.data.inception}</p>
                  </div>
                </div>
              )}
              {facts.data?.data.website && (
                <div className="flex gap-3 p-4">
                  <Globe className="mt-0.5 h-5 w-5 text-burnt" />
                  <div>
                    <p className="text-sm font-semibold">Official website</p>
                    <ExtLink href={facts.data.data.website} className="break-all text-sm">
                      {new URL(facts.data.data.website).hostname}
                    </ExtLink>
                  </div>
                </div>
              )}
            </div>
            <SourceLine source="Wikidata (CC0)" href={`https://www.wikidata.org/wiki/${l.id}`} updated={facts.data?.fetchedAt} stale={facts.data?.stale} />
          </aside>
        </div>

        <div className="mt-12">
          <h2 className="mb-4 text-2xl font-semibold">Nearby attractions</h2>
          {nearby.length ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {nearby.slice(0, 4).map((n, i) => (
                <div key={n.x.id}>
                  <LandmarkCard l={n.x} index={i} compact />
                  <p className="mt-1 text-xs text-muted">{Math.round(n.d)} km away</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">No other directory landmarks within 150 km.</p>
          )}
        </div>
      </Container>
    </>
  );
}
