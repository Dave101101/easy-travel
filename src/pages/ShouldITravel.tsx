import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, XCircle, AlertTriangle, ShieldAlert, Stamp, Wallet, Newspaper, CloudSun, Landmark as LandmarkIcon, MapPinned, Quote, ArrowRight, Info } from 'lucide-react';
import { PageHeader, Container, Empty, Loading, Notice, ScoreRing, SourceLine } from '../components/ui';
import { CountryPicker } from '../components/CountryPicker';
import { LandmarkCard, SecurityPill, NewsItem } from '../components/cards';
import { VisaDetail } from '../components/VisaPanel';
import { useAllScores, useDataset } from '../hooks/useData';
import { useRates } from '../hooks/useRates';
import { useStore, store, type Interest } from '../lib/storage';
import { getCountry } from '../lib/countries';
import { advisoryList, priceLevel, hazardsFor } from '../lib/scoring';
import { assessCountry, levelToClass } from '../lib/security';
import { LEVEL_LABEL } from '../lib/sources/advisories';
import { estimateBudget } from '../lib/budget';
import { bestMonths, monthComfort } from '../lib/climate';
import { decodeRequirement, VISA_META } from '../lib/visa';
import { MONTHS, cx, fmtMoney, parseAmount } from '../lib/format';

const INTERESTS: { id: Interest; label: string; cats: string[] }[] = [
  { id: 'beaches', label: 'Beaches', cats: ['beaches'] },
  { id: 'culture', label: 'Culture', cats: ['cultural', 'museums', 'religious'] },
  { id: 'history', label: 'History', cats: ['historical'] },
  { id: 'nature', label: 'Nature', cats: ['natural', 'parks', 'waterfalls'] },
  { id: 'adventure', label: 'Adventure', cats: ['mountains', 'parks'] },
  { id: 'city', label: 'Cities & architecture', cats: ['architecture', 'museums'] },
  { id: 'relaxation', label: 'Relaxation', cats: ['beaches', 'parks'] },
  { id: 'food', label: 'Food', cats: [] },
];

function Point({ kind, children }: { kind: 'pro' | 'con' | 'concern'; children: React.ReactNode }) {
  const Icon = kind === 'pro' ? CheckCircle2 : kind === 'con' ? XCircle : AlertTriangle;
  const color = kind === 'pro' ? 'text-sec-green' : kind === 'con' ? 'text-terracotta' : 'text-sec-red';
  return (
    <li className="flex gap-2.5 text-sm">
      <Icon className={cx('mt-0.5 h-4 w-4 shrink-0', color)} />
      <span>{children}</span>
    </li>
  );
}

export default function ShouldITravel() {
  const [params] = useSearchParams();
  const { prefs } = useStore();
  const [dest, setDest] = useState<string | null>(params.get('dest'));
  const [budgetText, setBudgetText] = useState('1,500,000');
  const [currency, setCurrency] = useState(prefs.currency || 'NGN');
  const [days, setDays] = useState(7);
  const [month, setMonth] = useState((new Date().getMonth() + 1) % 12);
  const [interests, setInterests] = useState<Interest[]>(prefs.interests.length ? prefs.interests : ['culture', 'nature']);
  const [submitted, setSubmitted] = useState(!!params.get('dest'));
  const passport = prefs.passport;
  const { scores, data, loading } = useAllScores();
  const lm = useDataset('landmarks');
  const climate = useDataset('climate');
  const news = useDataset('news');
  const fx = useRates();
  const c = getCountry(dest);

  const a = useMemo(() => {
    if (!c || loading) return null;
    const score = scores.get(c.iso2);
    const adv = advisoryList(data, c.iso2);
    const sec = assessCountry(adv);
    const visa = data.visa?.passports[passport] ? decodeRequirement(data.visa.passports[passport][data.visa.destinations.indexOf(c.iso2)]) : null;
    const pl = priceLevel(data, c.iso3);
    const budget = parseAmount(budgetText) ?? 0;
    const usdTo = fx.rates?.[currency];
    const est = pl && usdTo ? estimateBudget({ priceLevel: pl.value, travellers: 1, days, style: prefs.style, accommodation: prefs.style === 'budget' ? 'guesthouse' : prefs.style === 'luxury' ? 'resort' : 'hotel', budget, usdToUser: usdTo }) : null;
    const cl = climate.data?.countries[c.iso2];
    const best = cl ? bestMonths(cl.months) : null;
    const comfort = cl ? monthComfort(cl.months[month]) : null;
    const wanted = new Set(INTERESTS.filter((i) => interests.includes(i.id)).flatMap((i) => i.cats));
    const matching = (lm.data?.landmarks ?? []).filter((l) => l.country === c.iso2 && wanted.has(l.category));
    const hz = hazardsFor(data, c.iso3).filter((h) => h.alert !== 'Green');
    const regional = adv.flatMap((x) => x.regional.filter((r) => r.level >= 3).map((r) => ({ ...r, source: x.source })));
    const cat = (id: string) => score?.categories.find((k) => k.id === id)?.score ?? null;
    const re = new RegExp(`\\b${c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    const headlines = (news.data?.articles ?? []).filter((n) => n.country === c.iso2 || re.test(n.title)).slice(0, 5);

    const pros: React.ReactNode[] = [];
    const cons: React.ReactNode[] = [];
    const concerns: React.ReactNode[] = [];

    if (visa) {
      if (visa.type === 'visa-free' || visa.type === 'own') pros.push(<>Visa-free entry for your passport{visa.days ? ` for up to ${visa.days} days` : ''}.</>);
      else if (visa.type === 'visa-on-arrival') pros.push(<>Visa available on arrival for your passport.</>);
      else if (visa.type === 'e-visa' || visa.type === 'eta') cons.push(<>You need to apply online ({VISA_META[visa.type].label.toLowerCase()}) before travelling.</>);
      else if (visa.type === 'embassy') cons.push(<>An embassy visa is required. Allow several weeks for appointments and processing.</>);
      else if (visa.type === 'no-admission') concerns.push(<>The visa dataset records that your passport is <strong>not currently admitted</strong>.</>);
    }
    if (est) {
      if (est.remaining >= 0) pros.push(<>Your budget covers the estimated {fmtMoney(est.total, currency)} for {days} days ({prefs.style}), leaving about {fmtMoney(est.remaining, currency)}.</>);
      else cons.push(<>Estimated costs ({fmtMoney(est.total, currency)}) exceed your budget by {fmtMoney(-est.remaining, currency)} at a {prefs.style} travel style.</>);
    }
    if (comfort != null && best) {
      if (best.indices.includes(month)) pros.push(<>{MONTHS[month]} falls within the most comfortable season ({best.label}).</>);
      else if (comfort < 0.45) cons.push(<>{MONTHS[month]} is climatically one of the less comfortable months. Best months: {best.label}.</>);
    }
    if (matching.length >= 3) pros.push(<>{matching.length} notable landmarks match your interests.</>);
    else if (wanted.size) cons.push(<>Few directory landmarks match your selected interests ({matching.length}).</>);
    for (const id of ['healthcare', 'infrastructure', 'transport', 'stability', 'affordability'] as const) {
      const s = cat(id);
      const label = score?.categories.find((k) => k.id === id)?.label;
      if (s != null && s >= 75) pros.push(<>Strong {label?.toLowerCase()} indicators ({s}/100).</>);
      if (s != null && s < 40) cons.push(<>Weak {label?.toLowerCase()} indicators ({s}/100).</>);
    }
    for (const x of adv) if (x.level && x.level >= 3) concerns.push(<>{x.source === 'uk' ? 'UK FCDO' : x.source === 'us' ? 'US State Department' : 'Government of Canada'}: {x.label}.</>);
    if (regional.length) concerns.push(<>Official advisories warn against travel to {regional.length} specific area{regional.length > 1 ? 's' : ''}. See regional differences below.</>);
    for (const h of hz) concerns.push(<>{h.alert} natural-hazard alert: {h.name}.</>);
    if (!adv.length) concerns.push(<>No official advisory data is available. This platform cannot assess security, and missing data is not evidence of safety.</>);

    let verdict: { title: string; tone: 'green' | 'yellow' | 'orange' | 'red' | 'grey'; text: string };
    if (!sec.level) verdict = { title: 'Insufficient information', tone: 'grey', text: 'Without official advisories, we cannot give a security-informed assessment.' };
    else if (sec.level === 4) verdict = { title: 'Official advice against all travel', tone: 'red', text: 'At least one government advises against all travel to this destination. Travel insurance is likely to be invalid.' };
    else if (sec.level === 3) verdict = { title: 'Serious concerns: reconsider or limit travel', tone: 'orange', text: 'Governments advise reconsidering travel or avoiding non-essential travel to the country or significant parts of it.' };
    else if (regional.length) verdict = { title: 'Travel possible with regional restrictions', tone: 'yellow', text: 'Most of the country carries lower advisory levels, but specific areas are subject to warnings.' };
    else if (sec.level === 2) verdict = { title: 'Travel with increased caution', tone: 'yellow', text: 'Advisories recommend heightened awareness, but do not advise against travel.' };
    else verdict = { title: 'No official advice against travel', tone: 'green', text: 'Normal precautions are advised. This is not a guarantee of safety.' };

    return { score, sec, visa, est, cl, best, matching, hz, regional, pros, cons, concerns, verdict, headlines, adv };
  }, [c, loading, scores, data, passport, budgetText, currency, days, month, interests, lm.data, climate.data, fx.rates, prefs.style, news.data]);

  return (
    <>
      <PageHeader eyebrow="Should I travel there?" title="Your personal destination assessment" intro="Combine security, visa rules, costs, climate, attractions, news and official advisories into one transparent assessment. It explains advantages and concerns; it cannot guarantee safety." />
      <Container className="py-8">
        <div className="card mb-8 grid gap-4 p-6 md:grid-cols-2 lg:grid-cols-4">
          <CountryPicker label="Passport nationality" value={passport} onChange={(v) => v && store.setPrefs({ passport: v })} />
          <CountryPicker label="Destination" value={dest} onChange={(v) => { setDest(v); setSubmitted(false); }} />
          <div className="grid grid-cols-[1fr_96px] gap-2">
            <div>
              <label className="label" htmlFor="sb">Budget</label>
              <input id="sb" className="input" value={budgetText} onChange={(e) => setBudgetText(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="sc">Currency</label>
              <select id="sc" className="input px-2" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {Object.keys(fx.rates ?? { NGN: 1, USD: 1 }).sort().map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="sd">Days</label>
              <input id="sd" type="number" min={1} max={120} className="input" value={days} onChange={(e) => setDays(Math.max(1, Math.min(120, Number(e.target.value) || 1)))} />
            </div>
            <div>
              <label className="label" htmlFor="sm">Month</label>
              <select id="sm" className="input" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                {MONTHS.map((m, i) => (
                  <option key={m} value={i}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="md:col-span-2 lg:col-span-3">
            <span className="label">Travel preferences</span>
            <div className="flex flex-wrap gap-2">
              {INTERESTS.map((i) => (
                <button
                  key={i.id}
                  className={interests.includes(i.id) ? 'chip-active' : 'chip'}
                  onClick={() => {
                    const next = interests.includes(i.id) ? interests.filter((x) => x !== i.id) : [...interests, i.id];
                    setInterests(next);
                    store.setPrefs({ interests: next });
                  }}
                >
                  {i.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-end">
            <button className="btn-primary w-full" disabled={!dest} onClick={() => setSubmitted(true)}>
              Assess destination <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!submitted || !c ? (
          <Empty title="Choose a destination and press “Assess destination”" message="Your assessment will appear here. Nothing you enter leaves your browser." />
        ) : !a ? (
          <Loading label="Building your assessment…" />
        ) : (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
            <div className="card overflow-hidden">
              <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center" style={{ background: `${{ green: '#3F8F4F', yellow: '#E0B53A', orange: '#E07B2E', red: '#B8322A', grey: '#A39B92' }[a.verdict.tone]}1f` }}>
                <ScoreRing score={a.score?.overall ?? null} size={100} stroke={9} />
                <div className="flex-1">
                  <p className="eyebrow">
                    {getCountry(passport)?.flag} {getCountry(passport)?.name} passport → {c.flag} {c.name}
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold sm:text-3xl">{a.verdict.title}</h2>
                  <p className="mt-1 text-earth-soft">{a.verdict.text}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <SecurityPill cls={a.sec.cls} />
                    {a.visa && <span className="rounded-full px-2.5 py-1 text-xs font-semibold text-white" style={{ background: VISA_META[a.visa.type].color }}>{VISA_META[a.visa.type].label}</span>}
                  </div>
                </div>
              </div>
              <div className="grid gap-6 p-6 md:grid-cols-3">
                <div>
                  <h3 className="mb-3 font-semibold text-sec-green">Advantages</h3>
                  <ul className="space-y-2">{a.pros.length ? a.pros.map((p, i) => <Point key={i} kind="pro">{p}</Point>) : <li className="text-sm text-muted">None identified from the available data.</li>}</ul>
                </div>
                <div>
                  <h3 className="mb-3 font-semibold text-terracotta">Disadvantages</h3>
                  <ul className="space-y-2">{a.cons.length ? a.cons.map((p, i) => <Point key={i} kind="con">{p}</Point>) : <li className="text-sm text-muted">None identified from the available data.</li>}</ul>
                </div>
                <div>
                  <h3 className="mb-3 font-semibold text-sec-red">Potential concerns</h3>
                  <ul className="space-y-2">{a.concerns.length ? a.concerns.map((p, i) => <Point key={i} kind="concern">{p}</Point>) : <li className="text-sm text-muted">No official warnings in the current data. This is not a guarantee of safety.</li>}</ul>
                </div>
              </div>
              <p className="flex gap-2 border-t border-line px-6 py-3 text-xs text-muted">
                <Info className="h-4 w-4 shrink-0" /> Rule-based assessment from published data, not generative AI. Always read the official advisories and buy appropriate travel insurance.
              </p>
            </div>

            <section>
              <h3 className="mb-3 flex items-center gap-2 text-xl font-semibold"><ShieldAlert className="h-5 w-5 text-burnt" /> Security & official advisories</h3>
              <div className="grid gap-3 md:grid-cols-3">
                {a.adv.map((x) => (
                  <div key={x.source} className="card p-4 text-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">{x.source === 'uk' ? 'UK FCDO' : x.source === 'us' ? 'US State Dept' : 'Gov. of Canada'}</p>
                    <div className="my-2"><SecurityPill cls={levelToClass(x.level)} /></div>
                    <p>{x.label}</p>
                    <a href={x.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-semibold text-burnt hover:underline">Read advisory ↗</a>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h3 className="mb-3 flex items-center gap-2 text-xl font-semibold"><MapPinned className="h-5 w-5 text-burnt" /> Regional security differences</h3>
              {a.regional.length ? (
                <div className="card divide-y divide-line">
                  {a.regional.map((r, i) => (
                    <div key={i} className="flex gap-3 p-4 text-sm">
                      <SecurityPill cls={levelToClass(r.level)} className="shrink-0 self-start" />
                      <div>
                        <p className="flex gap-1.5 text-earth-soft"><Quote className="h-3.5 w-3.5 shrink-0 text-amber" />{r.text}</p>
                        <p className="mt-1 text-xs text-muted">{r.source === 'uk' ? 'UK FCDO' : 'US State Department'} · {LEVEL_LABEL[r.level]}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">The UK and US advisories do not single out specific regions at high-caution or critical levels.</p>
              )}
              <Link to={`/security/${c.slug}`} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-burnt hover:underline">Open the interactive regional security map →</Link>
            </section>

            <section>
              <h3 className="mb-3 flex items-center gap-2 text-xl font-semibold"><Stamp className="h-5 w-5 text-burnt" /> Visa requirements</h3>
              <VisaDetail passport={passport} dest={c.iso2} />
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="card p-5">
                <h3 className="mb-3 flex items-center gap-2 text-xl font-semibold"><Wallet className="h-5 w-5 text-burnt" /> Affordability</h3>
                {a.est ? (
                  <>
                    <p className="text-sm text-earth-soft">Estimated cost for one traveller, {days} days, {prefs.style} style:</p>
                    <p className="mt-1 font-display text-3xl font-semibold">{fmtMoney(a.est.total, currency)}</p>
                    <p className={cx('mt-1 text-sm font-semibold', a.est.remaining < 0 ? 'text-terracotta' : 'text-sec-green')}>
                      {a.est.remaining < 0 ? `Shortfall of ${fmtMoney(-a.est.remaining, currency)}` : `Within budget, ${fmtMoney(a.est.remaining, currency)} to spare`}
                    </p>
                    <p className="mt-2 text-xs text-muted">Model estimate from World Bank price levels; excludes flights and visa fees. <Link to={`/budget?dest=${c.iso2}`} className="text-burnt underline">Adjust in the budget calculator</Link>.</p>
                  </>
                ) : (
                  <Notice tone="stale">Cost estimate unavailable (missing price or exchange-rate data).</Notice>
                )}
              </section>
              <section className="card p-5">
                <h3 className="mb-3 flex items-center gap-2 text-xl font-semibold"><CloudSun className="h-5 w-5 text-burnt" /> Weather & season</h3>
                {a.cl && a.best ? (
                  <>
                    <p className="text-sm">Best months at {a.cl.place}: <strong>{a.best.label}</strong></p>
                    <p className="mt-1 text-sm text-earth-soft">
                      {MONTHS[month]} averages: highs {Math.round(a.cl.months[month].tmax)} °C, lows {Math.round(a.cl.months[month].tmin)} °C, {a.cl.months[month].precip} mm of rain.
                    </p>
                    <Link to={`/country/${c.slug}/weather`} className="mt-2 inline-block text-sm font-semibold text-burnt hover:underline">Live forecast & climate chart →</Link>
                  </>
                ) : (
                  <p className="text-sm text-muted">Climate data unavailable.</p>
                )}
              </section>
            </div>

            <section>
              <h3 className="mb-3 flex items-center gap-2 text-xl font-semibold"><Newspaper className="h-5 w-5 text-burnt" /> Current news</h3>
              {a.headlines.length ? (
                <div className="card px-5">{a.headlines.map((h) => <NewsItem key={h.url} a={h} showCountry={false} />)}</div>
              ) : (
                <p className="text-sm text-muted">No recent headlines about {c.name} in the latest news snapshot.</p>
              )}
              <Link to={`/country/${c.slug}/news`} className="mt-2 inline-block text-sm font-semibold text-burnt hover:underline">Open the live {c.name} news feed →</Link>
            </section>

            <section>
              <h3 className="mb-3 flex items-center gap-2 text-xl font-semibold"><LandmarkIcon className="h-5 w-5 text-burnt" /> Attractions for your interests</h3>
              {a.matching.length ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">{a.matching.slice(0, 8).map((l, i) => <LandmarkCard key={l.id} l={l} index={i} compact />)}</div>
              ) : (
                <p className="text-sm text-muted">No directory landmarks match your selected interests in {c.name}.</p>
              )}
            </section>
            <SourceLine source="Official advisories, World Bank, Passport Index dataset, Open-Meteo, GDELT/RSS, Wikidata" updated={data.advisories?.fetchedAt} />
          </motion.div>
        )}
      </Container>
    </>
  );
}
