/*
 * Destination Intelligence: a transparent, rule-based weighted scoring model.
 *
 * This is ordinary arithmetic on published data, not generative AI.
 * Every category score is built from named inputs, each normalised to 0–100 with
 * stated bounds. Missing inputs are never filled in: the category is computed from
 * what exists, and its confidence drops. If too little data exists, no score is shown.
 */
import type { AdvisoriesFile, Hazard, IndicatorsFile, Landmark } from './types';
import type { AdvisoryRecord, Level } from './sources/advisories';
import { decodeRequirement, VISA_META } from './visa';
import { getCountry, type Country } from './countries';

export interface ScoreInput {
  key: string;
  label: string;
  raw: string; // human-readable value
  score: number; // 0–100
  weight: number; // weight inside the category
  year?: number | string;
  source: string;
}

export interface CategoryScore {
  id: CategoryId;
  label: string;
  weight: number;
  score: number | null;
  confidence: number; // 0–1, share of the category's inputs that had data
  inputs: ScoreInput[];
  missing: string[];
  explanation: string;
}

export interface DestinationScore {
  iso2: string;
  overall: number | null;
  confidence: number;
  confidenceLabel: 'High' | 'Medium' | 'Low' | 'Insufficient';
  categories: CategoryScore[];
  updated: string[]; // dataset dates involved
}

export type CategoryId =
  | 'security'
  | 'affordability'
  | 'tourism'
  | 'visa'
  | 'infrastructure'
  | 'healthcare'
  | 'transport'
  | 'stability'
  | 'environment'
  | 'current';

export const CATEGORY_DEFS: { id: CategoryId; label: string; weight: number; description: string }[] = [
  { id: 'security', label: 'Security', weight: 18, description: 'Official travel advisory levels (UK, US, Canada) and the intentional homicide rate.' },
  { id: 'affordability', label: 'Affordability', weight: 12, description: 'Price level for household consumption relative to the United States (World Bank PPP ÷ exchange rate).' },
  { id: 'tourism', label: 'Tourism experience', weight: 12, description: 'UNESCO World Heritage sites, notable landmarks recorded in Wikidata, and international arrivals.' },
  { id: 'visa', label: 'Visa accessibility', weight: 10, description: 'Entry requirement for the selected passport (Passport Index dataset).' },
  { id: 'infrastructure', label: 'Infrastructure', weight: 8, description: 'Electricity access, internet use and safely managed drinking water.' },
  { id: 'healthcare', label: 'Healthcare', weight: 10, description: 'Life expectancy, physicians per 1,000 people and safely managed sanitation.' },
  { id: 'transport', label: 'Transportation', weight: 8, description: 'Transport infrastructure quality (Logistics Performance Index) and air passengers per resident.' },
  { id: 'stability', label: 'Political stability', weight: 10, description: 'World Bank Worldwide Governance Indicators: Political Stability and Absence of Violence/Terrorism.' },
  { id: 'environment', label: 'Environmental conditions', weight: 6, description: 'Fine-particle (PM2.5) air pollution and active natural-hazard alerts.' },
  { id: 'current', label: 'Current travel conditions', weight: 6, description: 'Most recent advisory levels, recent advisory changes and natural-hazard alerts in the past 30 days.' },
];

// ───────────── Normalisation helpers ─────────────
const clamp = (x: number) => Math.max(0, Math.min(100, x));
/** Linear: lo → 0, hi → 100 (lo may be greater than hi for "lower is better") */
export const lin = (x: number, lo: number, hi: number) => clamp(((x - lo) / (hi - lo)) * 100);
/** Logarithmic: lo → 0, hi → 100 */
export const logScale = (x: number, lo: number, hi: number) => clamp(((Math.log10(Math.max(x, 1e-9)) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * 100);

export const LEVEL_SCORE: Record<Level, number> = { 1: 100, 2: 70, 3: 35, 4: 5 };

export interface ScoringData {
  indicators?: IndicatorsFile | null;
  advisories?: AdvisoriesFile | null;
  hazards?: Hazard[] | null;
  visa?: { destinations: string[]; passports: Record<string, string[]> } | null;
  landmarkCounts?: Map<string, { total: number; heritage: number }> | null;
}

function ind(data: ScoringData, iso3: string, code: string): [number, number] | null {
  return data.indicators?.values?.[iso3]?.[code] ?? null;
}

/** Price level relative to the United States (1.0 = US prices). */
export function priceLevel(data: ScoringData, iso3: string): { value: number; year: number } | null {
  const ppp = ind(data, iso3, 'PA.NUS.PRVT.PP');
  const fx = ind(data, iso3, 'PA.NUS.FCRF');
  const usPpp = ind(data, 'USA', 'PA.NUS.PRVT.PP');
  if (!ppp || !fx || fx[0] <= 0) {
    // Euro-area members report no national exchange rate: use the euro rate
    const eur = ind(data, 'EMU', 'PA.NUS.FCRF') ?? ind(data, 'DEU', 'PA.NUS.FCRF');
    if (ppp && eur && getCountry(iso3)?.currencies.some((c) => c.code === 'EUR')) return { value: ppp[0] / eur[0] / (usPpp?.[0] ?? 1), year: ppp[1] };
    return null;
  }
  return { value: ppp[0] / fx[0] / (usPpp?.[0] ?? 1), year: Math.min(ppp[1], fx[1]) };
}

export function advisoryList(data: ScoringData, iso2: string): AdvisoryRecord[] {
  const a = data.advisories?.countries?.[iso2];
  return a ? ([a.uk, a.us, a.ca].filter(Boolean) as AdvisoryRecord[]) : [];
}

const SOURCE_NAME = { uk: 'UK FCDO', us: 'US State Dept', ca: 'Gov. of Canada' } as const;

export function hazardsFor(data: ScoringData, iso3: string): Hazard[] {
  return (data.hazards ?? []).filter((h) => h.iso3.includes(iso3));
}

function category(id: CategoryId, inputs: ScoreInput[], expected: string[], explain: (s: number) => string): CategoryScore {
  const def = CATEGORY_DEFS.find((c) => c.id === id)!;
  const present = new Set(inputs.map((i) => i.key));
  const missing = expected.filter((e) => !present.has(e));
  const wsum = inputs.reduce((s, i) => s + i.weight, 0);
  const score = wsum > 0 ? Math.round(inputs.reduce((s, i) => s + i.score * i.weight, 0) / wsum) : null;
  // Expected weight: each expected input counts equally when computing confidence
  const confidence = expected.length ? (expected.length - missing.length) / expected.length : 0;
  return {
    id,
    label: def.label,
    weight: def.weight,
    score,
    confidence,
    inputs,
    missing,
    explanation: score == null ? 'Not enough published data to score this category.' : explain(score),
  };
}

const band = (s: number) => (s >= 80 ? 'very strong' : s >= 65 ? 'strong' : s >= 50 ? 'moderate' : s >= 35 ? 'weak' : 'very weak');

export function scoreDestination(iso2: string, passport: string, data: ScoringData): DestinationScore {
  const c = getCountry(iso2) as Country;
  const iso3 = c?.iso3;
  const cats: CategoryScore[] = [];
  const WB = 'World Bank';
  const v = (code: string) => (iso3 ? ind(data, iso3, code) : null);

  // Security
  {
    const inputs: ScoreInput[] = [];
    const adv = advisoryList(data, iso2).filter((a) => a.level);
    if (adv.length) {
      const avg = adv.reduce((s, a) => s + LEVEL_SCORE[a.level!], 0) / adv.length;
      inputs.push({
        key: 'advisory',
        label: 'Official travel advisories',
        raw: adv.map((a) => `${SOURCE_NAME[a.source]}: level ${a.level}`).join(' · '),
        score: Math.round(avg),
        weight: 0.7,
        source: 'UK FCDO / US State Dept / Gov. of Canada',
      });
    }
    const hom = v('VC.IHR.PSRC.P5');
    if (hom) inputs.push({ key: 'homicide', label: 'Intentional homicides', raw: `${hom[0].toFixed(1)} per 100,000`, score: Math.round(logScale(hom[0], 40, 0.3)), weight: 0.3, year: hom[1], source: WB });
    cats.push(category('security', inputs, ['advisory', 'homicide'], (s) => `Security indicators are ${band(s)}. ${adv.length ? `Advisory levels: ${inputs[0].raw}.` : ''}`));
  }

  // Affordability
  {
    const inputs: ScoreInput[] = [];
    const pl = iso3 ? priceLevel(data, iso3) : null;
    if (pl) inputs.push({ key: 'price', label: 'Price level vs United States', raw: `${Math.round(pl.value * 100)}% of US prices`, score: Math.round(lin(pl.value, 1.3, 0.25)), weight: 1, year: pl.year, source: `${WB} (PPP ÷ exchange rate)` });
    const infl = v('FP.CPI.TOTL.ZG');
    if (infl && pl) inputs.push({ key: 'inflation', label: 'Consumer price inflation', raw: `${infl[0].toFixed(1)}% a year`, score: Math.round(lin(infl[0], 40, 2)), weight: 0.15, year: infl[1], source: WB });
    cats.push(category('affordability', inputs, ['price', 'inflation'], (s) => (s >= 65 ? 'Prices for visitors are likely to be low compared with Western Europe and North America.' : s >= 40 ? 'Prices are moderate.' : 'Prices are high by international standards.')));
  }

  // Tourism experience
  {
    const inputs: ScoreInput[] = [];
    const lc = data.landmarkCounts?.get(iso2);
    if (lc) {
      inputs.push({ key: 'heritage', label: 'UNESCO World Heritage sites (Wikidata)', raw: `${lc.heritage}`, score: Math.round(lin(Math.log1p(lc.heritage), 0, Math.log1p(60))), weight: 0.4, source: 'Wikidata' });
      inputs.push({ key: 'landmarks', label: 'Notable landmarks in this directory', raw: `${lc.total}`, score: Math.round(lin(Math.log1p(lc.total), 0, Math.log1p(250))), weight: 0.3, source: 'Wikidata' });
    }
    const arr = v('ST.INT.ARVL');
    if (arr) inputs.push({ key: 'arrivals', label: 'International tourist arrivals', raw: arr[0].toLocaleString('en-GB'), score: Math.round(logScale(arr[0], 5e4, 8e7)), weight: 0.3, year: arr[1], source: WB });
    cats.push(category('tourism', inputs, ['heritage', 'landmarks', 'arrivals'], (s) => `The recorded tourism offer is ${band(s)}.`));
  }

  // Visa accessibility (passport specific)
  {
    const inputs: ScoreInput[] = [];
    const vd = data.visa;
    if (vd && vd.passports[passport]) {
      const idx = vd.destinations.indexOf(iso2);
      const info = decodeRequirement(vd.passports[passport][idx]);
      if (info) {
        const meta = VISA_META[info.type];
        inputs.push({ key: 'visa', label: `Entry requirement for ${getCountry(passport)?.name ?? passport} passport`, raw: `${meta.label}${info.days ? ` (${info.days} days)` : ''}`, score: meta.access, weight: 1, source: 'Passport Index dataset' });
      }
    }
    cats.push(category('visa', inputs, ['visa'], (s) => (s >= 85 ? 'Entry is straightforward for this passport.' : s >= 60 ? 'An online application or authorisation is needed before travel.' : 'A visa must be obtained in advance; plan extra time.')));
  }

  // Infrastructure
  {
    const inputs: ScoreInput[] = [];
    const el = v('EG.ELC.ACCS.ZS');
    const net = v('IT.NET.USER.ZS');
    const wat = v('SH.H2O.SMDW.ZS');
    if (el) inputs.push({ key: 'electricity', label: 'Access to electricity', raw: `${el[0].toFixed(0)}%`, score: Math.round(lin(el[0], 40, 100)), weight: 1, year: el[1], source: WB });
    if (net) inputs.push({ key: 'internet', label: 'Internet users', raw: `${net[0].toFixed(0)}%`, score: Math.round(lin(net[0], 15, 95)), weight: 1, year: net[1], source: WB });
    if (wat) inputs.push({ key: 'water', label: 'Safely managed drinking water', raw: `${wat[0].toFixed(0)}%`, score: Math.round(lin(wat[0], 20, 99)), weight: 1, year: wat[1], source: WB });
    cats.push(category('infrastructure', inputs, ['electricity', 'internet', 'water'], (s) => `Basic infrastructure indicators are ${band(s)}.`));
  }

  // Healthcare
  {
    const inputs: ScoreInput[] = [];
    const le = v('SP.DYN.LE00.IN');
    const ph = v('SH.MED.PHYS.ZS');
    const san = v('SH.STA.SMSS.ZS');
    if (le) inputs.push({ key: 'life', label: 'Life expectancy', raw: `${le[0].toFixed(1)} years`, score: Math.round(lin(le[0], 55, 84)), weight: 1, year: le[1], source: WB });
    if (ph) inputs.push({ key: 'physicians', label: 'Physicians', raw: `${ph[0].toFixed(2)} per 1,000`, score: Math.round(lin(ph[0], 0.1, 4)), weight: 1, year: ph[1], source: WB });
    if (san) inputs.push({ key: 'sanitation', label: 'Safely managed sanitation', raw: `${san[0].toFixed(0)}%`, score: Math.round(lin(san[0], 10, 98)), weight: 0.6, year: san[1], source: WB });
    cats.push(category('healthcare', inputs, ['life', 'physicians', 'sanitation'], (s) => `Health system indicators are ${band(s)}. ${s < 50 ? 'Comprehensive travel insurance with medical evacuation is strongly advisable.' : ''}`));
  }

  // Transportation
  {
    const inputs: ScoreInput[] = [];
    const lpi = v('LP.LPI.INFR.XQ');
    const air = v('IS.AIR.PSGR');
    const pop = v('SP.POP.TOTL');
    if (lpi) inputs.push({ key: 'lpi', label: 'Transport infrastructure quality (LPI)', raw: `${lpi[0].toFixed(1)} / 5`, score: Math.round(lin(lpi[0], 1.8, 4.3)), weight: 1, year: lpi[1], source: WB });
    if (air && pop) {
      const pc = air[0] / pop[0];
      inputs.push({ key: 'air', label: 'Air passengers per resident', raw: pc.toFixed(2), score: Math.round(logScale(pc, 0.01, 3)), weight: 0.7, year: air[1], source: WB });
    }
    cats.push(category('transport', inputs, ['lpi', 'air'], (s) => `Transport connectivity indicators are ${band(s)}.`));
  }

  // Political stability
  {
    const inputs: ScoreInput[] = [];
    const pv = v('GOV_WGI_PV.SC');
    const rl = v('GOV_WGI_RL.SC');
    if (pv) inputs.push({ key: 'pv', label: 'Political stability & absence of violence', raw: `${pv[0].toFixed(0)} / 100`, score: Math.round(pv[0]), weight: 1, year: pv[1], source: `${WB} WGI` });
    if (rl) inputs.push({ key: 'rl', label: 'Rule of law', raw: `${rl[0].toFixed(0)} / 100`, score: Math.round(rl[0]), weight: 0.4, year: rl[1], source: `${WB} WGI` });
    cats.push(category('stability', inputs, ['pv', 'rl'], (s) => `Governance indicators place political stability as ${band(s)}.`));
  }

  // Environment
  const hz = iso3 ? hazardsFor(data, iso3) : [];
  const hazardScore = () => clamp(100 - hz.reduce((s, h) => s + (h.alert === 'Red' ? 50 : h.alert === 'Orange' ? 25 : 5), 0));
  {
    const inputs: ScoreInput[] = [];
    const pm = v('EN.ATM.PM25.MC.M3');
    if (pm) inputs.push({ key: 'pm25', label: 'PM2.5 air pollution', raw: `${pm[0].toFixed(1)} µg/m³`, score: Math.round(lin(pm[0], 60, 5)), weight: 1, year: pm[1], source: WB });
    if (data.hazards) inputs.push({ key: 'hazards', label: 'GDACS hazard alerts (30 days)', raw: hz.length ? hz.map((h) => `${h.alert} ${h.type}`).join(', ') : 'None', score: hazardScore(), weight: 0.6, source: 'GDACS' });
    cats.push(category('environment', inputs, ['pm25', 'hazards'], (s) => `Environmental conditions are ${band(s)}.${hz.length ? ` ${hz.length} hazard alert(s) recorded in the past 30 days.` : ''}`));
  }

  // Current conditions
  {
    const inputs: ScoreInput[] = [];
    const adv = advisoryList(data, iso2).filter((a) => a.level);
    if (adv.length) {
      const worst = Math.max(...adv.map((a) => a.level!)) as Level;
      inputs.push({ key: 'worst', label: 'Most cautious current advisory', raw: `Level ${worst}`, score: LEVEL_SCORE[worst], weight: 1, source: 'Official advisories' });
      const recent = adv.filter((a) => a.updated && Date.now() - Date.parse(a.updated) < 30 * 86400_000);
      inputs.push({ key: 'recent', label: 'Advisories revised in the last 30 days', raw: `${recent.length} of ${adv.length}`, score: recent.length ? 70 : 100, weight: 0.3, source: 'Official advisories' });
    }
    if (data.hazards) inputs.push({ key: 'hazards', label: 'Active hazard alerts', raw: hz.length ? `${hz.length}` : 'None', score: hazardScore(), weight: 0.5, source: 'GDACS' });
    cats.push(category('current', inputs, ['worst', 'recent', 'hazards'], (s) => (s >= 80 ? 'No significant current warnings.' : s >= 50 ? 'Some current warnings apply; review the advisories.' : 'Serious current warnings apply.')));
  }

  // Overall: weighted mean of categories that have data
  const scored = cats.filter((c) => c.score != null);
  const totalW = CATEGORY_DEFS.reduce((s, c) => s + c.weight, 0);
  const confidence = cats.reduce((s, c) => s + c.weight * c.confidence, 0) / totalW;
  const wsum = scored.reduce((s, c) => s + c.weight, 0);
  let overall = wsum ? Math.round(scored.reduce((s, c) => s + c.score! * c.weight, 0) / wsum) : null;
  // A destination with "do not travel"/"avoid all travel" advice is capped, so that strong
  // indicators elsewhere can never present it as a top destination.
  const worst = Math.max(0, ...advisoryList(data, iso2).map((a) => a.level ?? 0));
  if (overall != null && worst === 4) overall = Math.min(overall, 30);
  // Security is required for an overall rating
  const sec = cats.find((c) => c.id === 'security')!;
  const insufficient = confidence < 0.45 || sec.score == null;
  return {
    iso2,
    overall: insufficient ? null : overall,
    confidence,
    confidenceLabel: insufficient ? 'Insufficient' : confidence >= 0.8 ? 'High' : confidence >= 0.6 ? 'Medium' : 'Low',
    categories: cats,
    updated: [data.indicators?.fetchedAt, data.advisories?.fetchedAt].filter(Boolean) as string[],
  };
}

export function landmarkCounts(list: Landmark[]): Map<string, { total: number; heritage: number }> {
  const m = new Map<string, { total: number; heritage: number }>();
  for (const l of list) {
    const e = m.get(l.country) ?? { total: 0, heritage: 0 };
    e.total++;
    if (l.heritage) e.heritage++;
    m.set(l.country, e);
  }
  return m;
}

export function scoreColor(s: number | null | undefined): string {
  if (s == null) return '#A39B92';
  if (s >= 75) return '#3F8F4F';
  if (s >= 60) return '#8DAA3B';
  if (s >= 45) return '#E0B53A';
  if (s >= 30) return '#E07B2E';
  return '#B8322A';
}
