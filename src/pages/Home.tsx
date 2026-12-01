import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, Stamp, HelpCircle, TrendingUp, Sparkles, Gem, Plane, History, Newspaper, BookOpen, Landmark as LandmarkIcon } from 'lucide-react';
import { Container, Section, MoreLink, CardGridSkeleton, Empty, SourceLine, Notice } from '../components/ui';
import { GlobalSearch } from '../components/GlobalSearch';
import { CountryCard, LandmarkCard, NewsItem } from '../components/cards';
import { useAllScores, useDataset } from '../hooks/useData';
import { useStore, store } from '../lib/storage';
import { getCountry, mainCountries } from '../lib/countries';
import { commonsImage } from '../lib/live';
import { countryCovers, GUIDES } from '../lib/guides';
import { decodeRequirement, VISA_META } from '../lib/visa';
import { fmtCompact } from '../lib/format';
import type { Landmark } from '../lib/types';

function Hero({ slides }: { slides: Landmark[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (slides.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), 7000);
    return () => clearInterval(t);
  }, [slides.length]);
  const cur = slides[i];
  const { prefs } = useStore();
  const passport = getCountry(prefs.passport);
  return (
    <div className="relative isolate overflow-hidden bg-earth">
      <AnimatePresence mode="popLayout">
        {cur && (
          <motion.img
            key={cur.id}
            src={commonsImage(cur.image, 1600)!}
            alt=""
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2 }}
            onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
            className="absolute inset-0 -z-10 h-full w-full object-cover"
          />
        )}
      </AnimatePresence>
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-earth/70 via-earth/45 to-earth/85" />
      <Container className="flex min-h-[620px] flex-col justify-center py-20 text-white sm:min-h-[680px]">
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-amber">
          Global destination intelligence
        </motion.p>
        <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="max-w-3xl text-4xl font-semibold leading-[1.05] sm:text-6xl">
          Discover the world. <span className="italic text-amber">Travel informed.</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mt-5 max-w-2xl text-lg text-white/85">
          Explore every country's attractions, visa rules, regional security, live news and costs, all from official and open data sources.
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-8 max-w-2xl text-earth">
          <GlobalSearch />
        </motion.div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link to="/visa" className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm backdrop-blur hover:bg-white/25">
            <Stamp className="h-4 w-4" /> Visa options for {passport?.flag} {passport?.name} passport
          </Link>
          <Link to="/security" className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm backdrop-blur hover:bg-white/25">
            <ShieldCheck className="h-4 w-4" /> Regional security maps
          </Link>
          <Link to="/should-i-travel" className="inline-flex items-center gap-2 rounded-full bg-burnt px-4 py-2 text-sm font-semibold hover:bg-burnt-dark">
            <HelpCircle className="h-4 w-4" /> Should I travel there?
          </Link>
        </div>
        {cur && (
          <Link to={`/landmark/${cur.id}`} className="mt-auto self-end pt-10 text-right text-xs text-white/70 hover:text-white">
            {cur.name}, {getCountry(cur.country)?.name} · Photo: Wikimedia Commons
          </Link>
        )}
      </Container>
    </div>
  );
}

export default function Home() {
  const { scores, loading, data, passport } = useAllScores();
  const landmarks = useDataset('landmarks-top');
  const trending = useDataset('trending');
  const news = useDataset('news');
  const { recent } = useStore();
  const covers = useMemo(() => countryCovers(landmarks.data?.landmarks ?? []), [landmarks.data]);
  const p = getCountry(passport);

  const slides = useMemo(() => (landmarks.data?.landmarks ?? []).filter((l) => l.image && l.heritage).slice(0, 8), [landmarks.data]);

  const trendingCountries = useMemo(() => {
    const t = trending.data;
    if (!t) return [];
    return t.countries
      // growth is only meaningful when both months were measured
      .filter((c) => c.views > 20_000 && c.previousViews > 0 && getCountry(c.iso2))
      .map((c) => ({ ...c, growth: c.views / c.previousViews }))
      .sort((a, b) => b.growth - a.growth)
      .slice(0, 8);
  }, [trending.data]);

  const popular = useMemo(
    () =>
      mainCountries
        .map((c) => ({ c, a: data.indicators?.values[c.iso3]?.['ST.INT.ARVL'] }))
        .filter((x) => x.a)
        .sort((a, b) => b.a![0] - a.a![0])
        .slice(0, 8),
    [data.indicators],
  );

  const recommended = useMemo(
    () =>
      [...scores.values()]
        .filter((s) => s.overall != null && s.iso2 !== passport)
        .sort((a, b) => b.overall! - a.overall!)
        .slice(0, 8),
    [scores, passport],
  );

  const ctx = { scores, data, passport, landmarks: landmarks.data?.landmarks ?? [] };
  const gems = useMemo(() => (loading || !landmarks.data ? [] : GUIDES.find((g) => g.slug === 'worth-exploring')!.build(ctx).slice(0, 8)), [loading, scores, landmarks.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const visaFriendly = useMemo(() => {
    const v = data.visa;
    if (!v?.passports[passport]) return [];
    return mainCountries
      .map((c) => ({ c, info: decodeRequirement(v.passports[passport][v.destinations.indexOf(c.iso2)]), s: scores.get(c.iso2)?.overall ?? 0 }))
      .filter((x) => x.info && (x.info.type === 'visa-free' || x.info.type === 'visa-on-arrival'))
      .sort((a, b) => b.s - a.s)
      .slice(0, 8);
  }, [data.visa, passport, scores]);

  const trendingAttractions = useMemo(() => {
    const byId = new Map((landmarks.data?.landmarks ?? []).map((l) => [l.id, l]));
    const t = trending.data?.attractions ?? [];
    if (t.length >= 4)
      return {
        live: true,
        list: [...t]
          .sort((a, b) => b.views - a.views)
          .map((x) => byId.get(x.id))
          .filter((l): l is Landmark => !!l && !!l.image)
          .slice(0, 8),
      };
    return { live: false, list: (landmarks.data?.landmarks ?? []).filter((l) => l.image).slice(0, 8) };
  }, [trending.data, landmarks.data]);

  const headlines = useMemo(() => {
    const all = news.data?.articles ?? [];
    const tourism = all.filter((a) => a.categories.includes('tourism')).slice(0, 3);
    const rest = all.filter((a) => !tourism.includes(a)).slice(0, 6 - tourism.length);
    return [...tourism, ...rest].sort((a, b) => b.date.localeCompare(a.date));
  }, [news.data]);

  return (
    <>
      <Hero slides={slides} />

      <div className="border-b border-line bg-white">
        <Container className="grid grid-cols-2 gap-4 py-6 text-center sm:grid-cols-4">
          {[
            [mainCountries.length, 'countries & territories'],
            [landmarks.data ? landmarks.data.landmarks.length : null, 'landmarks from Wikidata'],
            [3, 'official advisory sources'],
            [data.visa ? Object.keys(data.visa.passports).length : null, 'passports covered'],
          ].map(([n, l]) => (
            <div key={l as string}>
              <div className="font-display text-2xl font-semibold text-burnt sm:text-3xl">{n == null ? '…' : fmtCompact(n as number)}</div>
              <div className="text-xs uppercase tracking-wider text-muted">{l}</div>
            </div>
          ))}
        </Container>
      </div>

      <Container>
        <Section
          eyebrow="Trending now"
          title={
            <span className="flex items-center gap-2">
              <TrendingUp className="h-6 w-6 text-burnt" /> Trending countries
            </span>
          }
          subtitle="Countries whose English Wikipedia articles gained the most readers last month: a signal of public interest, not a recommendation."
          action={<MoreLink to="/countries">All countries</MoreLink>}
        >
          {trending.isLoading ? (
            <CardGridSkeleton />
          ) : trendingCountries.length ? (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {trendingCountries.map((t, i) => (
                  <CountryCard key={t.iso2} iso2={t.iso2} image={covers.get(t.iso2)} score={scores.get(t.iso2)} index={i} badge={`${t.growth >= 1 ? '+' : ''}${Math.round((t.growth - 1) * 100)}% readers`} subtitle={`${fmtCompact(t.views)} page views in ${trending.data!.month}`} />
                ))}
              </div>
              <SourceLine className="mt-4" source="Wikimedia pageviews API" href="https://wikimedia.org/api/rest_v1/" updated={trending.data?.fetchedAt} />
            </>
          ) : (
            <Empty title="Trending data is not available yet" message="The pageview snapshot has not been generated or the source was unavailable. It refreshes automatically." />
          )}
        </Section>

        <Section eyebrow="Most visited" title="Popular destinations" subtitle="Ranked by recorded international tourist arrivals (UN Tourism via the World Bank). The year of each figure is shown." action={<MoreLink to="/map">See on the map</MoreLink>}>
          {loading ? (
            <CardGridSkeleton />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {popular.map((x, i) => (
                <CountryCard key={x.c.iso2} iso2={x.c.iso2} image={covers.get(x.c.iso2)} score={scores.get(x.c.iso2)} index={i} subtitle={`${fmtCompact(x.a![0])} arrivals (${x.a![1]})`} />
              ))}
            </div>
          )}
        </Section>

        <Section
          eyebrow={`For ${p?.flag ?? ''} ${p?.name ?? ''} passport holders`}
          title={
            <span className="flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-burnt" /> Recommended destinations
            </span>
          }
          subtitle="Highest overall Destination Intelligence scores, including visa accessibility for your passport."
          action={<MoreLink to="/countries?sort=score">Full ranking</MoreLink>}
        >
          {loading ? (
            <CardGridSkeleton />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {recommended.map((s, i) => (
                <CountryCard key={s.iso2} iso2={s.iso2} image={covers.get(s.iso2)} score={s} index={i} />
              ))}
            </div>
          )}
        </Section>

        <Section
          eyebrow="Off the beaten path"
          title={
            <span className="flex items-center gap-2">
              <Gem className="h-6 w-6 text-burnt" /> Hidden travel gems
            </span>
          }
          subtitle="Overall score of 55+ with fewer than 2 million international arrivals a year."
          action={<MoreLink to="/guides/worth-exploring">Open the guide</MoreLink>}
        >
          {loading ? (
            <CardGridSkeleton />
          ) : gems.length ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {gems.map((g, i) => (
                <CountryCard key={g.iso2} iso2={g.iso2} image={covers.get(g.iso2)} score={scores.get(g.iso2)} index={i} subtitle={g.reason} />
              ))}
            </div>
          ) : (
            <Empty title="No hidden gems found with the current data" />
          )}
        </Section>

        <Section
          eyebrow="Landmarks"
          title={
            <span className="flex items-center gap-2">
              <LandmarkIcon className="h-6 w-6 text-burnt" /> {trendingAttractions.live ? 'Trending tourist attractions' : 'Most documented attractions'}
            </span>
          }
          subtitle={trendingAttractions.live ? 'Landmarks with the most English Wikipedia readers last month.' : 'Trending data is unavailable, so these are the landmarks documented in the most Wikipedia languages.'}
          action={<MoreLink to="/landmarks">Landmark directory</MoreLink>}
        >
          {landmarks.isLoading ? (
            <CardGridSkeleton />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {trendingAttractions.list.map((l, i) => (
                <LandmarkCard key={l.id} l={l} index={i} />
              ))}
            </div>
          )}
        </Section>

        <Section
          eyebrow="Easy entry"
          title={
            <span className="flex items-center gap-2">
              <Plane className="h-6 w-6 text-burnt" /> Favourable visa access for {p?.name}
            </span>
          }
          subtitle="Visa-free or visa-on-arrival destinations for your passport, best-rated first. Always confirm with the destination's official immigration authority."
          action={<MoreLink to="/visa">Visa explorer</MoreLink>}
        >
          {loading ? (
            <CardGridSkeleton />
          ) : visaFriendly.length ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {visaFriendly.map((x, i) => (
                <CountryCard key={x.c.iso2} iso2={x.c.iso2} image={covers.get(x.c.iso2)} score={scores.get(x.c.iso2)} index={i} badge={VISA_META[x.info!.type].label} subtitle={x.info!.days ? `Stay up to ${x.info!.days} days` : x.c.subregion} />
              ))}
            </div>
          ) : (
            <Empty title="No visa data for this passport" message="The visa dataset does not include this nationality or could not be loaded." />
          )}
        </Section>

        <Section
          eyebrow="Live"
          title={
            <span className="flex items-center gap-2">
              <Newspaper className="h-6 w-6 text-burnt" /> Global news highlights
            </span>
          }
          action={<MoreLink to="/news">All news</MoreLink>}
        >
          {news.isError ? (
            <Notice tone="stale">News is temporarily unavailable. Please check back shortly.</Notice>
          ) : (
            <div className="card px-5">
              {headlines.map((a) => (
                <NewsItem key={a.url} a={a} />
              ))}
              {news.isLoading && <CardGridSkeleton n={2} h="h-20" />}
            </div>
          )}
          <SourceLine className="mt-3" source="GDELT Project & publisher RSS feeds" href="https://www.gdeltproject.org" updated={news.data?.fetchedAt} />
        </Section>

        <Section
          eyebrow="Curated"
          title={
            <span className="flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-burnt" /> Featured travel guides
            </span>
          }
          action={<MoreLink to="/guides">All guides</MoreLink>}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {GUIDES.slice(0, 8).map((g, i) => (
              <motion.div key={g.slug} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.04 }}>
                <Link to={`/guides/${g.slug}`} className="card group flex h-full flex-col p-5 transition hover:-translate-y-1 hover:border-terracotta">
                  <span className="font-display text-4xl text-amber">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="mt-2 text-lg font-semibold group-hover:text-burnt">{g.title}</h3>
                  <p className="mt-1 text-sm text-earth-soft">{g.intro}</p>
                </Link>
              </motion.div>
            ))}
          </div>
        </Section>

        <Section
          eyebrow="Your history"
          title={
            <span className="flex items-center gap-2">
              <History className="h-6 w-6 text-burnt" /> Recently explored
            </span>
          }
          subtitle="Stored only in this browser."
          action={recent.length ? <button className="text-sm font-semibold text-burnt" onClick={() => store.clearRecent()}>Clear history</button> : undefined}
        >
          {recent.length ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {recent.slice(0, 8).map((iso, i) => (
                <CountryCard key={iso} iso2={iso} image={covers.get(iso)} score={scores.get(iso)} index={i} />
              ))}
            </div>
          ) : (
            <Empty title="Nothing explored yet" message="Countries you open will appear here for quick access." />
          )}
        </Section>
      </Container>
    </>
  );
}
