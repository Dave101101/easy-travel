import { useEffect, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Building2, Bus, Clock, Coins, Globe2, HeartPulse, Languages, MapPin, Palette, Phone, Users, Plug, ArrowLeft, Scale, HelpCircle } from 'lucide-react';
import { getCountry, wikiTitle } from '../lib/countries';
import { useAllScores, useDataset } from '../hooks/useData';
import { store } from '../lib/storage';
import { commonsImage } from '../lib/live';
import { Container, Img, ScoreRing, Stat, Tabs, Empty, MoreLink, SourceLine, Badge } from '../components/ui';
import { FavButton, LandmarkCard, SaveButton, SecurityPill } from '../components/cards';
import { WikiBlock } from '../components/WikiBlock';
import { IntelligencePanel } from '../components/IntelligencePanel';
import { SecurityPanel } from '../components/SecurityPanel';
import { NewsPanel } from '../components/NewsPanel';
import { VisaPanel, useVisa } from '../components/VisaPanel';
import { WeatherPanel } from '../components/WeatherPanel';
import { CostsPanel } from '../components/CostsPanel';
import { advisoryList } from '../lib/scoring';
import { assessCountry } from '../lib/security';
import { bestMonths } from '../lib/climate';
import { VISA_META } from '../lib/visa';
import { fmtCompact, fmtNumber } from '../lib/format';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'intelligence', label: 'Destination score' },
  { id: 'security', label: 'Security' },
  { id: 'visa', label: 'Visa' },
  { id: 'attractions', label: 'Attractions' },
  { id: 'weather', label: 'Weather & climate' },
  { id: 'costs', label: 'Costs' },
  { id: 'news', label: 'News' },
] as const;
type Tab = (typeof TABS)[number]['id'];

function IndicatorRow({ label, v, unit, digits = 0 }: { label: string; v?: [number, number]; unit?: string; digits?: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/70 py-2 text-sm last:border-0">
      <span className="text-earth-soft">{label}</span>
      <span className="text-right font-semibold">
        {v ? `${fmtNumber(v[0], digits)}${unit ?? ''}` : <span className="font-normal text-muted">No data</span>}
        {v && <span className="ml-1 text-xs font-normal text-muted">({v[1]})</span>}
      </span>
    </div>
  );
}

function TopicCard({ icon: Icon, title, titles, children }: { icon: any; title: string; titles: string[]; children?: React.ReactNode }) {
  return (
    <div className="card p-5">
      <h3 className="mb-3 flex items-center gap-2 text-lg font-semibold">
        <Icon className="h-5 w-5 text-burnt" /> {title}
      </h3>
      {children}
      <WikiBlock titles={titles} className="mt-3" />
    </div>
  );
}

export default function CountryProfile() {
  const { code, tab: tabParam } = useParams();
  const nav = useNavigate();
  const c = getCountry(code);
  const tab = (TABS.some((t) => t.id === tabParam) ? tabParam : 'overview') as Tab;
  const { scores, data, loading, passport } = useAllScores();
  const landmarks = useDataset('landmarks');
  const extra = useDataset('countries-extra');
  const climate = useDataset('climate');
  const { info: visaInfo } = useVisa(passport, c?.iso2 ?? '');

  useEffect(() => {
    if (c) {
      store.visit(c.iso2);
      document.title = `${c.name} · Easy Travel`;
    }
  }, [c]);

  const lms = useMemo(() => (landmarks.data?.landmarks ?? []).filter((l) => l.country === c?.iso2), [landmarks.data, c]);
  const cover = lms.find((l) => l.image);

  if (!c)
    return (
      <Container className="py-20">
        <Empty title="Country not found" message="Check the link or search for a destination.">
          <MoreLink to="/countries">Browse all countries</MoreLink>
        </Empty>
      </Container>
    );

  const score = scores.get(c.iso2);
  const v = data.indicators?.values[c.iso3] ?? {};
  const sec = assessCountry(advisoryList(data, c.iso2));
  const article = extra.data?.countries[c.iso2]?.article ?? wikiTitle(c);
  const cl = climate.data?.countries[c.iso2];
  const best = cl ? bestMonths(cl.months) : null;
  const setTab = (t: Tab) => nav(`/country/${c.slug}${t === 'overview' ? '' : `/${t}`}`, { replace: true });

  return (
    <>
      <div className="relative isolate overflow-hidden bg-earth text-white">
        <Img src={commonsImage(cover?.image, 1600)} alt={cover ? `${cover.name}, ${c.name}` : c.name} className="absolute inset-0 -z-10 h-full w-full opacity-60" quiet />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-earth via-earth/60 to-earth/20" />
        <Container className="pb-10 pt-8 sm:pt-12">
          <Link to="/countries" className="inline-flex items-center gap-1.5 text-sm text-white/80 hover:text-white">
            <ArrowLeft className="h-4 w-4" /> All countries
          </Link>
          <div className="mt-16 flex flex-col gap-6 sm:mt-24 md:flex-row md:items-end md:justify-between">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <div className="text-6xl leading-none" aria-hidden>
                {c.flag}
              </div>
              <h1 className="mt-3 text-4xl font-semibold sm:text-6xl">{c.name}</h1>
              <p className="mt-2 text-white/80">
                {c.official} · {c.subregion || c.continent}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <SecurityPill cls={sec.cls} />
                {visaInfo && <Badge color={VISA_META[visaInfo.type].color}>{VISA_META[visaInfo.type].label} for your passport</Badge>}
                {best && <Badge className="bg-white/15 text-white">Best: {best.label}</Badge>}
              </div>
            </motion.div>
            <div className="flex items-center gap-4">
              <div className="rounded-2xl bg-white/10 p-3 backdrop-blur">
                <ScoreRing score={loading ? null : score?.overall ?? null} size={88} stroke={8} />
              </div>
              <div className="text-sm">
                <p className="text-white/70">Overall destination rating</p>
                <p className="font-semibold">{loading ? 'Calculating…' : score?.overall != null ? `${score.overall}/100 · ${score.confidenceLabel} confidence` : 'Insufficient data'}</p>
                <div className="mt-2 flex gap-2">
                  <FavButton iso2={c.iso2} />
                </div>
              </div>
            </div>
          </div>
          {cover && <p className="mt-6 text-right text-xs text-white/60">Photo: {cover.name} · Wikimedia Commons</p>}
        </Container>
      </div>

      <div className="sticky top-16 z-[900] border-b border-line bg-cream/95 backdrop-blur">
        <Container className="py-3">
          <Tabs tabs={TABS.map((t) => ({ id: t.id, label: t.label }))} value={tab} onChange={setTab} />
        </Container>
      </div>

      <Container className="py-8">
        {tab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Capital" icon={<MapPin className="h-3.5 w-3.5" />} value={c.capital ?? '—'} />
              <Stat label="Population" icon={<Users className="h-3.5 w-3.5" />} value={v['SP.POP.TOTL'] ? fmtCompact(v['SP.POP.TOTL'][0]) : '—'} sub={v['SP.POP.TOTL'] ? `World Bank, ${v['SP.POP.TOTL'][1]}` : 'No data'} />
              <Stat label="Continent" icon={<Globe2 className="h-3.5 w-3.5" />} value={c.continent} sub={c.subregion} />
              <Stat label="Languages" icon={<Languages className="h-3.5 w-3.5" />} value={<span className="text-base">{c.languages.slice(0, 3).join(', ') || '—'}</span>} sub={c.languages.length > 3 ? `+${c.languages.length - 3} more` : undefined} />
              <Stat label="Currency" icon={<Coins className="h-3.5 w-3.5" />} value={<span className="text-base">{c.currencies.map((x) => `${x.name} (${x.code})`).join(', ') || '—'}</span>} />
              <Stat label="Time zone" icon={<Clock className="h-3.5 w-3.5" />} value={<span className="text-base">{c.timezones.length ? (c.timezones.length === 1 ? `UTC${c.timezones[0].utcOffset}` : `${c.timezones.length} zones`) : '—'}</span>} sub={c.timezones.slice(0, 2).map((t) => t.name).join(', ')} />
              <Stat label="Calling code" icon={<Phone className="h-3.5 w-3.5" />} value={c.callingCode ?? '—'} />
              <Stat label="Area" icon={<Plug className="h-3.5 w-3.5" />} value={`${fmtNumber(c.area)} km²`} sub={c.landlocked ? 'Landlocked' : 'Has coastline'} />
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
              <div className="card p-6">
                <p className="eyebrow">Tourism overview</p>
                <WikiBlock titles={[`Tourism_in_${article}`, `Tourism_in_${c.name.replace(/ /g, '_')}`, article]} className="mt-2" />
              </div>
              <div className="space-y-4">
                <div className="card p-5">
                  <p className="eyebrow mb-2">Climate & best time to visit</p>
                  {cl && best ? (
                    <>
                      <p className="font-display text-2xl font-semibold">{best.label}</p>
                      <p className="mt-1 text-sm text-earth-soft">Based on {climate.data?.period} daily climate records at {cl.place}.</p>
                      <button onClick={() => setTab('weather')} className="mt-2 text-sm font-semibold text-burnt hover:underline">
                        Full climate chart & live weather →
                      </button>
                    </>
                  ) : (
                    <p className="text-sm text-muted">{climate.isLoading ? 'Loading…' : 'Climate data not available.'}</p>
                  )}
                </div>
                <div className="card p-5">
                  <p className="eyebrow mb-2">Security at a glance</p>
                  <SecurityPill cls={sec.cls} />
                  <ul className="mt-3 space-y-1 text-sm text-earth-soft">
                    {advisoryList(data, c.iso2).map((a) => (
                      <li key={a.source}>
                        <strong className="text-earth">{a.source === 'uk' ? 'UK' : a.source === 'us' ? 'US' : 'Canada'}:</strong> {a.label}
                      </li>
                    ))}
                  </ul>
                  <button onClick={() => setTab('security')} className="mt-2 text-sm font-semibold text-burnt hover:underline">
                    Regional security map →
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div className="mb-4 flex items-end justify-between">
                <h2 className="text-2xl font-semibold">Famous attractions</h2>
                {lms.length > 4 && (
                  <button onClick={() => setTab('attractions')} className="text-sm font-semibold text-burnt hover:underline">
                    All {lms.length} landmarks →
                  </button>
                )}
              </div>
              {lms.length ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {lms.slice(0, 4).map((l, i) => (
                    <LandmarkCard key={l.id} l={l} index={i} compact />
                  ))}
                </div>
              ) : (
                <Empty title="No landmarks recorded yet" message="Wikidata has no landmarks for this country that meet the directory’s notability threshold." />
              )}
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <TopicCard icon={Building2} title="Infrastructure" titles={[`Infrastructure_of_${article}`, `Economy_of_${article}`]}>
                <IndicatorRow label="Access to electricity" v={v['EG.ELC.ACCS.ZS']} unit="%" />
                <IndicatorRow label="Internet users" v={v['IT.NET.USER.ZS']} unit="%" />
                <IndicatorRow label="Safely managed drinking water" v={v['SH.H2O.SMDW.ZS']} unit="%" />
              </TopicCard>
              <TopicCard icon={HeartPulse} title="Healthcare" titles={[`Healthcare_in_${article}`, `Health_in_${article}`, `Health_care_in_${article}`]}>
                <IndicatorRow label="Life expectancy" v={v['SP.DYN.LE00.IN']} unit=" years" digits={1} />
                <IndicatorRow label="Physicians per 1,000 people" v={v['SH.MED.PHYS.ZS']} digits={2} />
                <IndicatorRow label="Safely managed sanitation" v={v['SH.STA.SMSS.ZS']} unit="%" />
              </TopicCard>
              <TopicCard icon={Bus} title="Transportation" titles={[`Transport_in_${article}`, `Transportation_in_${article}`]}>
                <IndicatorRow label="Transport infrastructure (LPI, 1–5)" v={v['LP.LPI.INFR.XQ']} digits={1} />
                <IndicatorRow label="Air passengers carried" v={v['IS.AIR.PSGR']} />
              </TopicCard>
              <TopicCard icon={Palette} title="Culture & traditions" titles={[`Culture_of_${article}`, `Culture_in_${article}`]} />
            </div>

            <div>
              <h2 className="mb-4 text-2xl font-semibold">Cost of living & tourist expenses</h2>
              <CostsPanel iso2={c.iso2} />
            </div>

            <div className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-display text-xl font-semibold">Planning a trip to {c.name}?</p>
                <p className="text-sm text-earth-soft">Save it, compare it with other destinations, or get a full personalised assessment.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <SaveButton iso2={c.iso2} />
                <Link to={`/compare?c=${c.iso2}`} className="btn-ghost">
                  <Scale className="h-4 w-4" /> Compare
                </Link>
                <Link to={`/should-i-travel?dest=${c.iso2}`} className="btn-primary">
                  <HelpCircle className="h-4 w-4" /> Should I travel there?
                </Link>
              </div>
            </div>
            <SourceLine source="Country facts: mledoze/countries (ODbL), World Bank Open Data, Wikidata, Wikipedia" updated={data.indicators?.fetchedAt} />
          </div>
        )}

        {tab === 'intelligence' && (score ? <IntelligencePanel score={score} /> : <Empty title="Score not available" message="Required datasets are still loading or unavailable." />)}
        {tab === 'security' && <SecurityPanel iso2={c.iso2} />}
        {tab === 'visa' && <VisaPanel iso2={c.iso2} />}
        {tab === 'attractions' && (
          <div>
            {lms.length ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {lms.map((l, i) => (
                  <LandmarkCard key={l.id} l={l} index={i % 8} />
                ))}
              </div>
            ) : (
              <Empty title="No landmarks recorded" message="No landmarks for this country meet the directory’s notability threshold in Wikidata." />
            )}
            <SourceLine className="mt-4" source="Wikidata (CC0) · photos from Wikimedia Commons" href="https://www.wikidata.org" updated={landmarks.data?.fetchedAt} />
          </div>
        )}
        {tab === 'weather' && <WeatherPanel iso2={c.iso2} />}
        {tab === 'costs' && <CostsPanel iso2={c.iso2} />}
        {tab === 'news' && <NewsPanel iso2={c.iso2} />}
      </Container>
    </>
  );
}
