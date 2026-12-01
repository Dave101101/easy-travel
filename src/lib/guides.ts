// Curated travel guides. Each guide is a transparent rule applied to the same data the
// rest of the platform uses, so its list updates whenever the data does.
import type { DestinationScore, ScoringData } from './scoring';
import { priceLevel } from './scoring';
import { getCountry, mainCountries } from './countries';
import { decodeRequirement } from './visa';
import type { Landmark } from './types';

export interface GuideContext {
  scores: Map<string, DestinationScore>;
  data: ScoringData;
  passport: string;
  landmarks: Landmark[];
}

export interface GuideEntry {
  iso2: string;
  reason: string;
}

export interface Guide {
  slug: string;
  title: string;
  intro: string;
  rule: string;
  build: (ctx: GuideContext) => GuideEntry[];
}

const cat = (s: DestinationScore | undefined, id: string) => s?.categories.find((c) => c.id === id)?.score ?? null;
const notCritical = (ctx: GuideContext, iso2: string) => {
  const a = ctx.data.advisories?.countries?.[iso2];
  return ![a?.us?.level, a?.uk?.level, a?.ca?.level].includes(4);
};
const pl = (ctx: GuideContext, iso2: string) => {
  const c = getCountry(iso2);
  return c ? priceLevel(ctx.data, c.iso3) : null;
};
const visaFor = (ctx: GuideContext, iso2: string) => {
  const v = ctx.data.visa;
  if (!v?.passports[ctx.passport]) return null;
  return decodeRequirement(v.passports[ctx.passport][v.destinations.indexOf(iso2)]);
};
const pct = (x: number) => `${Math.round(x * 100)}% of US price levels`;

export const GUIDES: Guide[] = [
  {
    slug: 'cheapest-countries',
    title: 'Cheapest countries to visit',
    intro: 'Destinations where everyday prices are lowest relative to the United States.',
    rule: 'Lowest World Bank price level (PPP ÷ exchange rate). Destinations where any government advises against all travel are excluded.',
    build: (ctx) =>
      mainCountries
        .map((c) => ({ c, p: pl(ctx, c.iso2) }))
        .filter((x) => x.p && notCritical(ctx, x.c.iso2))
        .sort((a, b) => a.p!.value - b.p!.value)
        .slice(0, 20)
        .map((x) => ({ iso2: x.c.iso2, reason: `Prices around ${pct(x.p!.value)} (${x.p!.year})` })),
  },
  {
    slug: 'best-african-destinations',
    title: 'Best African destinations',
    intro: 'The highest-rated African countries on the Destination Intelligence score.',
    rule: 'African countries ranked by overall score (for your passport), excluding any with an “avoid all travel” advisory.',
    build: (ctx) =>
      mainCountries
        .filter((c) => c.continent === 'Africa' && ctx.scores.get(c.iso2)?.overall != null && notCritical(ctx, c.iso2))
        .sort((a, b) => ctx.scores.get(b.iso2)!.overall! - ctx.scores.get(a.iso2)!.overall!)
        .slice(0, 15)
        .map((c) => ({ iso2: c.iso2, reason: `Overall score ${ctx.scores.get(c.iso2)!.overall}/100` })),
  },
  {
    slug: 'beautiful-beaches',
    title: 'Countries with beautiful beaches',
    intro: 'Countries with the most notable beaches recorded in Wikidata.',
    rule: 'Count of beaches with a Wikipedia article in several languages, tie-broken by overall score. Excludes “avoid all travel” destinations.',
    build: (ctx) => {
      const counts = new Map<string, number>();
      for (const l of ctx.landmarks) if (l.category === 'beaches') counts.set(l.country, (counts.get(l.country) ?? 0) + 1);
      return [...counts.entries()]
        .filter(([iso]) => notCritical(ctx, iso))
        .sort((a, b) => b[1] - a[1] || (ctx.scores.get(b[0])?.overall ?? 0) - (ctx.scores.get(a[0])?.overall ?? 0))
        .slice(0, 15)
        .map(([iso, n]) => ({ iso2: iso, reason: `${n} notable beach${n > 1 ? 'es' : ''} in the directory` }));
    },
  },
  {
    slug: 'solo-travellers',
    title: 'Best destinations for solo travellers',
    intro: 'Places that combine strong security indicators with good infrastructure and transport.',
    rule: 'Average of Security (×2), Infrastructure and Transportation category scores; Security must be at least 70.',
    build: (ctx) =>
      mainCountries
        .map((c) => {
          const s = ctx.scores.get(c.iso2);
          const sec = cat(s, 'security');
          const inf = cat(s, 'infrastructure');
          const tr = cat(s, 'transport');
          if (sec == null || inf == null || tr == null || sec < 70) return null;
          return { iso2: c.iso2, v: (sec * 2 + inf + tr) / 4, sec };
        })
        .filter((x): x is { iso2: string; v: number; sec: number } => !!x)
        .sort((a, b) => b.v - a.v)
        .slice(0, 20)
        .map((x) => ({ iso2: x.iso2, reason: `Security ${x.sec}/100 · composite ${Math.round(x.v)}` })),
  },
  {
    slug: 'accessible-visa',
    title: 'Countries with accessible visa requirements',
    intro: 'Visa-free and visa-on-arrival destinations for your passport, best-rated first.',
    rule: 'Destinations marked visa-free or visa on arrival for your passport, ranked by overall score.',
    build: (ctx) =>
      mainCountries
        .map((c) => ({ c, v: visaFor(ctx, c.iso2), s: ctx.scores.get(c.iso2)?.overall }))
        .filter((x) => x.v && (x.v.type === 'visa-free' || x.v.type === 'visa-on-arrival') && x.c.iso2 !== ctx.passport)
        .sort((a, b) => (b.s ?? 0) - (a.s ?? 0))
        .slice(0, 24)
        .map((x) => ({ iso2: x.c.iso2, reason: x.v!.type === 'visa-free' ? `Visa-free${x.v!.days ? ` for ${x.v!.days} days` : ''}` : 'Visa on arrival' })),
  },
  {
    slug: 'cultural-tourism',
    title: 'Best destinations for cultural tourism',
    intro: 'Countries richest in UNESCO World Heritage sites, museums and historic landmarks.',
    rule: 'UNESCO World Heritage sites + museums + historic and religious landmarks recorded in Wikidata.',
    build: (ctx) => {
      const m = new Map<string, { whs: number; other: number }>();
      for (const l of ctx.landmarks) {
        const e = m.get(l.country) ?? { whs: 0, other: 0 };
        if (l.heritage) e.whs++;
        if (['museums', 'historical', 'religious', 'cultural'].includes(l.category)) e.other++;
        m.set(l.country, e);
      }
      return [...m.entries()]
        .filter(([iso]) => notCritical(ctx, iso))
        .sort((a, b) => b[1].whs * 2 + b[1].other - (a[1].whs * 2 + a[1].other))
        .slice(0, 20)
        .map(([iso, e]) => ({ iso2: iso, reason: `${e.whs} World Heritage sites · ${e.other} cultural landmarks` }));
    },
  },
  {
    slug: 'affordable-international',
    title: 'Affordable international destinations',
    intro: 'Low-cost destinations that still have reasonable security indicators.',
    rule: 'Price level below 55% of the US, with a Security score of at least 55, ranked by overall score.',
    build: (ctx) =>
      mainCountries
        .map((c) => ({ c, p: pl(ctx, c.iso2), s: ctx.scores.get(c.iso2) }))
        .filter((x) => x.p && x.p.value < 0.55 && (cat(x.s, 'security') ?? 0) >= 55)
        .sort((a, b) => (b.s?.overall ?? 0) - (a.s?.overall ?? 0))
        .slice(0, 20)
        .map((x) => ({ iso2: x.c.iso2, reason: `${pct(x.p!.value)} · security ${cat(x.s, 'security')}/100` })),
  },
  {
    slug: 'worth-exploring',
    title: 'Countries worth exploring',
    intro: 'Hidden gems: well-rated destinations that receive relatively few international visitors.',
    rule: 'Overall score of at least 55 and fewer than 2 million recorded international arrivals a year.',
    build: (ctx) =>
      mainCountries
        .map((c) => ({ c, s: ctx.scores.get(c.iso2), arr: ctx.data.indicators?.values[c.iso3]?.['ST.INT.ARVL'] }))
        .filter((x) => x.s?.overall != null && x.s.overall >= 55 && x.arr && x.arr[0] < 2_000_000)
        .sort((a, b) => b.s!.overall! - a.s!.overall!)
        .slice(0, 20)
        .map((x) => ({ iso2: x.c.iso2, reason: `Score ${x.s!.overall} · ${Math.round(x.arr![0] / 1000).toLocaleString('en-GB')}k arrivals (${x.arr![1]})` })),
  },
];

/** The most-linked landmark photo in a country, used as its cover image */
export function countryCovers(landmarks: Landmark[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const l of landmarks) if (l.image && !m.has(l.country)) m.set(l.country, l.image);
  return m;
}
