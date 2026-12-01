/*
 * Easy Travel data snapshot.
 *
 * Fetches every free public source the app relies on and writes timestamped JSON
 * into public/data. Run by a scheduled GitHub Action (see .github/workflows/snapshot.yml)
 * and can be run locally with `npm run snapshot` (or `npm run snapshot -- news advisories`).
 *
 * Rules:
 *  - A source that fails keeps its previous file; meta.json records the failure.
 *  - Empty or malformed responses never overwrite good data.
 *  - Requests are throttled to respect each provider's limits.
 */
import fs from 'node:fs';
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import { countries, mainCountries, iso2FromName, byIso3, getCountry } from '../src/lib/countries';
import { INDICATORS, type IndicatorValues } from '../src/lib/indicators';
import { NEWS_CATEGORIES, LANDMARK_CATEGORIES, categorize } from '../src/lib/catalog';
import { encodeRequirement } from '../src/lib/visa';
import {
  parseUkRegional,
  parseUsRegional,
  ukCountryLevel,
  ukLabel,
  usLevelFromTitle,
  usLabelFromTitle,
  caLevel,
  CA_LABEL,
  stripTags,
  type AdvisoryRecord,
} from '../src/lib/sources/advisories';
import type {
  AdvisoriesFile,
  Article,
  ClimateFile,
  CountryExtraFile,
  Hazard,
  HazardsFile,
  IndicatorsFile,
  Landmark,
  LandmarksFile,
  MetaFile,
  NewsFile,
  TrendingFile,
  VisaFile,
} from '../src/lib/types';

const OUT = path.resolve('public/data');
const UA = 'EasyTravel/1.0 (open-source travel information site; https://github.com/Dave101101/easy-travel)';
const now = () => new Date().toISOString();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

fs.mkdirSync(OUT, { recursive: true });

function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(OUT, file), 'utf8')) as T;
  } catch {
    return null;
  }
}
function writeJson(file: string, data: unknown) {
  fs.writeFileSync(path.join(OUT, file), JSON.stringify(data));
}

async function get(url: string, opts: { json?: boolean; tries?: number; headers?: Record<string, string>; timeoutMs?: number } = {}): Promise<any> {
  const tries = opts.tries ?? 3;
  let lastErr: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: opts.json === false ? '*/*' : 'application/json', ...opts.headers },
        signal: AbortSignal.timeout(opts.timeoutMs ?? 60_000),
      });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return opts.json === false ? await res.text() : await res.json();
    } catch (e) {
      lastErr = e;
      await sleep(6500 * (i + 1));
    }
  }
  throw lastErr;
}

const meta: MetaFile = readJson<MetaFile>('meta.json') ?? { generatedAt: now(), sources: {} };

async function task(key: string, fn: () => Promise<number>) {
  const started = now();
  process.stdout.write(`▶ ${key} … `);
  try {
    const records = await fn();
    meta.sources[key] = { ok: true, fetchedAt: now(), attemptedAt: started, records };
    console.log(`ok (${records})`);
  } catch (e: any) {
    const prev = meta.sources[key];
    meta.sources[key] = { ok: false, fetchedAt: prev?.fetchedAt ?? null, attemptedAt: started, error: String(e?.message ?? e).slice(0, 300), records: prev?.records };
    console.log(`FAILED: ${e?.message ?? e}`);
  }
  meta.generatedAt = now();
  writeJson('meta.json', meta);
}

function isFresh(key: string, days: number) {
  const s = meta.sources[key];
  return !!s?.fetchedAt && Date.now() - Date.parse(s.fetchedAt) < days * 86400_000 && fs.existsSync(path.join(OUT, `${key}.json`));
}

// ───────────────────────── World Bank indicators ─────────────────────────
async function indicators() {
  const values: IndicatorValues = {};
  for (const ind of INDICATORS) {
    const url = `https://api.worldbank.org/v2/country/all/indicator/${ind.code}?format=json&mrnev=1&per_page=1000${ind.source ? `&source=${ind.source}` : ''}`;
    const data = await get(url);
    if (!Array.isArray(data) || !Array.isArray(data[1])) throw new Error(`Unexpected response for ${ind.code}`);
    for (const row of data[1]) {
      if (row.value == null || !byIso3.has(row.countryiso3code)) continue;
      (values[row.countryiso3code] ??= {})[ind.code] = [Number(row.value), Number(row.date)];
    }
    await sleep(400);
  }
  const n = Object.keys(values).length;
  if (n < 150) throw new Error(`Only ${n} countries returned`);
  writeJson('indicators.json', { fetchedAt: now(), values } satisfies IndicatorsFile);
  return n;
}

// ───────────────────────── Official advisories ─────────────────────────
async function advisories() {
  const out: AdvisoriesFile = { fetchedAt: now(), countries: {} };
  const errors: string[] = [];

  // United States
  try {
    const us: any[] = await get('https://cadataapi.state.gov/api/TravelAdvisories');
    for (const a of us) {
      const name = String(a.Title).split(' - ')[0].replace(/travel advisory/i, '').trim();
      const iso = iso2FromName(name);
      const level = usLevelFromTitle(a.Title);
      if (!iso || !level) continue;
      const regional = parseUsRegional(a.Summary ?? '');
      const rec: AdvisoryRecord = {
        source: 'us',
        level,
        label: `Level ${level}: ${usLabelFromTitle(a.Title)}`,
        baselineLevel: level,
        updated: a.Updated ?? a.Published ?? null,
        url: a.Link,
        regional,
        hasRegional: regional.length > 0,
      };
      (out.countries[iso] ??= {}).us = rec;
    }
  } catch (e: any) {
    errors.push(`US: ${e.message}`);
  }

  // Canada
  try {
    const ca = await get('https://data.international.gc.ca/travel-voyage/index-alpha-eng.json');
    for (const [iso, v] of Object.entries<any>(ca.data ?? {})) {
      if (!getCountry(iso)) continue;
      const state = Number(v['advisory-state']);
      (out.countries[iso] ??= {}).ca = {
        source: 'ca',
        level: caLevel(state),
        label: v.eng?.['advisory-text'] ?? CA_LABEL[state],
        baselineLevel: caLevel(state),
        updated: v['date-published']?.asp ?? null,
        url: `https://travel.gc.ca/destinations/${v.eng?.['url-slug'] ?? ''}`,
        regional: [],
        hasRegional: !!v['has-regional-advisory'],
      };
    }
  } catch (e: any) {
    errors.push(`Canada: ${e.message}`);
  }

  // United Kingdom (one request per country)
  try {
    const index = await get('https://www.gov.uk/api/content/foreign-travel-advice');
    for (const child of index.links?.children ?? []) {
      const slug = child.details?.country?.slug;
      const iso = iso2FromName(child.details?.country?.name ?? '');
      if (!slug || !iso) continue;
      try {
        const page = await get(`https://www.gov.uk/api/content/foreign-travel-advice/${slug}`);
        const alert: string[] = page.details?.alert_status ?? [];
        const warn = (page.details?.parts ?? []).find((p: any) => p.slug === 'warnings-and-insurance');
        const regional = warn ? parseUkRegional(warn.body) : [];
        const level = ukCountryLevel(alert);
        (out.countries[iso] ??= {}).uk = {
          source: 'uk',
          slug,
          level,
          label: ukLabel(alert),
          baselineLevel: level === 2 ? 1 : level,
          updated: page.public_updated_at ?? page.updated_at ?? null,
          url: `https://www.gov.uk/foreign-travel-advice/${slug}`,
          regional,
          hasRegional: regional.length > 0,
        };
      } catch (e: any) {
        errors.push(`UK ${slug}: ${e.message}`);
      }
      await sleep(150);
    }
  } catch (e: any) {
    errors.push(`UK index: ${e.message}`);
  }

  const n = Object.keys(out.countries).length;
  if (n < 150) throw new Error(`Only ${n} countries; ${errors.slice(0, 5).join('; ')}`);
  // Keep previously fetched records for a source that failed this time
  const prev = readJson<AdvisoriesFile>('advisories.json');
  if (prev) {
    for (const [iso, v] of Object.entries(prev.countries)) {
      const cur = (out.countries[iso] ??= {});
      for (const s of ['us', 'uk', 'ca'] as const) if (!cur[s] && v[s]) (cur as any)[s] = v[s];
    }
  }
  writeJson('advisories.json', out);
  if (errors.length) console.warn('\n  advisory warnings:', errors.slice(0, 10).join(' | '));
  return n;
}

// ───────────────────────── GDACS natural hazards ─────────────────────────
async function hazards() {
  const to = new Date();
  const from = new Date(Date.now() - 30 * 86400_000);
  const d = (x: Date) => x.toISOString().slice(0, 10);
  const data = await get(
    `https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=EQ;TC;FL;VO;DR;WF&alertlevel=Green;Orange;Red&fromdate=${d(from)}&todate=${d(to)}&pagesize=100`,
  );
  const events: Hazard[] = (data.features ?? []).map((f: any): Hazard => {
    const p = f.properties ?? {};
    return {
      id: `${p.eventtype}-${p.eventid}`,
      type: p.eventtype,
      name: p.name ?? p.description,
      alert: p.alertlevel,
      iso3: String(p.iso3 ?? '')
        .split(/[,;]/)
        .map((s: string) => s.trim())
        .filter(Boolean),
      from: p.fromdate,
      to: p.todate,
      lat: f.geometry?.coordinates?.[1],
      lon: f.geometry?.coordinates?.[0],
      url: p.url?.report ?? 'https://www.gdacs.org',
      severity: p.severitydata?.severitytext,
    };
  });
  writeJson('hazards.json', { fetchedAt: now(), events } satisfies HazardsFile);
  return events.length;
}

// ───────────────────────── News: GDELT + RSS ─────────────────────────
const RSS_FEEDS: { url: string; publisher: string; categories?: string[] }[] = [
  { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', publisher: 'BBC News' },
  { url: 'https://feeds.bbci.co.uk/news/business/rss.xml', publisher: 'BBC News', categories: ['business'] },
  { url: 'https://feeds.bbci.co.uk/news/technology/rss.xml', publisher: 'BBC News', categories: ['technology'] },
  { url: 'https://feeds.bbci.co.uk/news/world/africa/rss.xml', publisher: 'BBC News' },
  { url: 'https://feeds.bbci.co.uk/news/world/asia/rss.xml', publisher: 'BBC News' },
  { url: 'https://feeds.bbci.co.uk/news/world/europe/rss.xml', publisher: 'BBC News' },
  { url: 'https://feeds.bbci.co.uk/news/world/latin_america/rss.xml', publisher: 'BBC News' },
  { url: 'https://feeds.bbci.co.uk/news/world/middle_east/rss.xml', publisher: 'BBC News' },
  { url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml', publisher: 'BBC News', categories: ['entertainment'] },
  { url: 'https://www.aljazeera.com/xml/rss/all.xml', publisher: 'Al Jazeera' },
  { url: 'https://www.theguardian.com/world/rss', publisher: 'The Guardian' },
  { url: 'https://www.theguardian.com/travel/rss', publisher: 'The Guardian', categories: ['tourism'] },
  { url: 'https://rss.dw.com/rdf/rss-en-all', publisher: 'DW' },
  { url: 'https://feeds.npr.org/1004/rss.xml', publisher: 'NPR' },
];

function gdeltDate(s: string): string {
  // 20261201T063000Z -> ISO
  const m = s?.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : s;
}

export function countryIsoFromGdelt(name: string | undefined): string | undefined {
  if (!name) return undefined;
  return iso2FromName(name) ?? undefined;
}

async function news() {
  const articles: Article[] = [];
  const failures: string[] = [];
  // GDELT: one request per category, one every ~6 seconds (provider limit: 1 per 5 s)
  for (const cat of NEWS_CATEGORIES) {
    const q = encodeURIComponent(`${cat.gdelt} sourcelang:english`);
    try {
      const data = await get(`https://api.gdeltproject.org/api/v2/doc/doc?query=${q}&mode=artlist&maxrecords=40&format=json&sort=hybridrel&timespan=2d`, { tries: 2 });
      for (const a of data.articles ?? []) {
        articles.push({
          title: String(a.title).trim(),
          url: a.url,
          publisher: a.domain,
          date: gdeltDate(a.seendate),
          image: a.socialimage || undefined,
          categories: [cat.id],
          country: countryIsoFromGdelt(a.sourcecountry),
          via: 'GDELT',
        });
      }
    } catch (e: any) {
      failures.push(`GDELT ${cat.id}: ${e.message}`);
    }
    await sleep(6500);
  }
  // RSS
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@' });
  for (const feed of RSS_FEEDS) {
    try {
      const xml = await get(feed.url, { json: false, tries: 2, timeoutMs: 30_000 });
      const doc = parser.parse(xml);
      const items: any[] = doc.rss?.channel?.item ?? doc['rdf:RDF']?.item ?? doc.feed?.entry ?? [];
      for (const it of (Array.isArray(items) ? items : [items]).slice(0, 40)) {
        const title = stripTags(String(it.title?.['#text'] ?? it.title ?? ''));
        const link = typeof it.link === 'string' ? it.link : it.link?.['@href'] ?? it.guid?.['#text'] ?? it.guid;
        const summary = stripTags(String(it.description ?? it.summary ?? '')).slice(0, 400);
        const date = it.pubDate ?? it['dc:date'] ?? it.updated ?? it.published;
        if (!title || !link) continue;
        const cats = new Set([...(feed.categories ?? []), ...categorize(`${title} ${summary}`)]);
        const media = it['media:thumbnail']?.['@url'] ?? it['media:content']?.['@url'];
        articles.push({
          title,
          url: String(link),
          publisher: feed.publisher,
          date: date ? new Date(date).toISOString() : now(),
          summary: summary || undefined,
          image: media,
          categories: [...cats],
          via: 'RSS',
        });
      }
    } catch (e: any) {
      failures.push(`RSS ${feed.url}: ${e.message}`);
    }
  }
  // De-duplicate by URL, merging categories
  const map = new Map<string, Article>();
  for (const a of articles) {
    const ex = map.get(a.url);
    if (ex) ex.categories = [...new Set([...ex.categories, ...a.categories])];
    else map.set(a.url, a);
  }
  const list = [...map.values()].filter((a) => !Number.isNaN(Date.parse(a.date))).sort((a, b) => b.date.localeCompare(a.date));
  if (list.length < 20) throw new Error(`Only ${list.length} articles. ${failures.slice(0, 4).join('; ')}`);
  writeJson('news.json', { fetchedAt: now(), articles: list.slice(0, 900) } satisfies NewsFile);
  if (failures.length) console.warn('\n  news warnings:', failures.join(' | '));
  return list.length;
}

// ───────────────────────── Visa dataset ─────────────────────────
async function visa() {
  const csv: string = await get('https://raw.githubusercontent.com/ilyankou/passport-index-dataset/master/passport-index-tidy-iso2.csv', { json: false });
  const rows = csv.trim().split(/\r?\n/).slice(1);
  const destinations = new Set<string>();
  const tmp: Record<string, Record<string, string>> = {};
  for (const r of rows) {
    const [p, d, req] = r.split(',');
    if (!p || !d) continue;
    destinations.add(d);
    (tmp[p] ??= {})[d] = encodeRequirement(req);
  }
  const dest = [...destinations].sort();
  const passports: Record<string, string[]> = {};
  for (const [p, m] of Object.entries(tmp)) passports[p] = dest.map((d) => m[d] ?? (d === p ? 'self' : 'unknown'));
  if (Object.keys(passports).length < 150) throw new Error('Visa dataset looks incomplete');
  let datasetUpdated: string | null = null;
  try {
    const headers: Record<string, string> = {};
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const commits = await get('https://api.github.com/repos/ilyankou/passport-index-dataset/commits?path=passport-index-tidy-iso2.csv&per_page=1', { headers, tries: 1 });
    datasetUpdated = commits?.[0]?.commit?.committer?.date ?? null;
  } catch {
    datasetUpdated = readJson<VisaFile>('visa.json')?.datasetUpdated ?? null;
  }
  writeJson('visa.json', {
    fetchedAt: now(),
    datasetUpdated,
    source: 'Passport Index dataset by Ilya Ilyankou (MIT), github.com/ilyankou/passport-index-dataset',
    destinations: dest,
    passports,
  } satisfies VisaFile);
  return Object.keys(passports).length;
}

// ───────────────────────── Wikidata: countries, landmarks ─────────────────────────
async function sparql(query: string) {
  const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`;
  const data = await get(url, { headers: { Accept: 'application/sparql-results+json' }, timeoutMs: 90_000, tries: 2 });
  return data.results.bindings as any[];
}
const qid = (uri: string) => uri.split('/').pop()!;
const commonsFile = (uri: string) => decodeURIComponent(uri.split('/Special:FilePath/').pop() ?? '');
function point(wkt: string): [number, number] | null {
  const m = wkt?.match(/Point\(([-\d.eE]+) ([-\d.eE]+)\)/);
  return m ? [Number(m[2]), Number(m[1])] : null;
}

async function countryExtra() {
  const rows = await sparql(`
SELECT ?c ?iso ?article ?capital ?capcoord WHERE {
  ?c wdt:P297 ?iso.
  OPTIONAL { ?article schema:about ?c; schema:isPartOf <https://en.wikipedia.org/>. }
  OPTIONAL { ?c p:P36 ?cs. ?cs ps:P36 ?capital. FILTER NOT EXISTS { ?cs pq:P582 ?end } ?capital wdt:P625 ?capcoord. }
}`);
  const out: CountryExtraFile = { fetchedAt: now(), countries: {} };
  for (const r of rows) {
    const iso = r.iso.value;
    if (!getCountry(iso)) continue;
    const cur = (out.countries[iso] ??= { qid: qid(r.c.value), article: null });
    if (r.article && !cur.article) cur.article = decodeURIComponent(r.article.value.split('/wiki/').pop()!);
    const p = r.capcoord ? point(r.capcoord.value) : null;
    if (p && cur.capitalLat == null) {
      cur.capitalQid = qid(r.capital.value);
      cur.capitalLat = p[0];
      cur.capitalLon = p[1];
    }
  }
  const n = Object.keys(out.countries).length;
  if (n < 150) throw new Error(`Only ${n} countries`);
  writeJson('countries-extra.json', out);
  return n;
}

/** Light file for the home page, country covers and search: each country's top 5 + the 600 most notable */
function writeLandmarksTop(list: Landmark[], fetchedAt: string) {
  const perCountry = new Map<string, number>();
  const top = list.filter((l, i) => {
    const n = perCountry.get(l.country) ?? 0;
    const keep = (i < 600 || n < 5) && !!l.image;
    if (keep) perCountry.set(l.country, n + 1);
    return keep;
  });
  const counts: Record<string, { total: number; heritage: number }> = {};
  for (const l of list) {
    const c = (counts[l.country] ??= { total: 0, heritage: 0 });
    c.total++;
    if (l.heritage) c.heritage++;
  }
  writeJson('landmarks-top.json', { fetchedAt, landmarks: top, counts } satisfies LandmarksFile);
}

async function landmarks() {
  const iso2ByQid = new Map<string, string>();
  const extra = readJson<CountryExtraFile>('countries-extra.json');
  if (!extra) throw new Error('countries-extra.json is required first');
  for (const [iso, v] of Object.entries(extra.countries)) iso2ByQid.set(v.qid, iso);

  const found = new Map<string, Landmark>();
  const add = (r: any, category: string, heritage: boolean) => {
    const id = qid(r.item.value);
    const country = iso2ByQid.get(qid(r.country.value));
    const p = r.coord ? point(r.coord.value) : null;
    if (!country || !p) return;
    const ex = found.get(id);
    if (ex) {
      ex.heritage ||= heritage;
      return;
    }
    const name = r.itemLabel?.value ?? id;
    if (/^Q\d+$/.test(name)) return; // no English label
    found.set(id, {
      id,
      name,
      description: r.desc?.value ?? '',
      country,
      category,
      image: r.image ? commonsFile(r.image.value) : null,
      lat: p[0],
      lon: p[1],
      links: Number(r.links?.value ?? 0),
      article: r.article ? decodeURIComponent(r.article.value.split('/wiki/').pop()!) : null,
      heritage,
    });
  };
  const fields = `?item ?itemLabel ?desc ?country ?image ?coord ?links ?article`;
  const optional = `
  OPTIONAL { ?item schema:description ?desc FILTER(LANG(?desc) = "en") }
  OPTIONAL { ?article schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>. }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }`;

  const failures: string[] = [];
  for (const cat of LANDMARK_CATEGORIES) {
    for (const cls of cat.classes) {
      try {
        const rows = await sparql(`
SELECT ${fields} WHERE {
  ?item wdt:P31 wd:${cls}; wikibase:sitelinks ?links. FILTER(?links >= ${cat.minLinks})
  ?item wdt:P17 ?country; wdt:P625 ?coord.
  OPTIONAL { ?item wdt:P18 ?image. }
  ${optional}
} LIMIT 1500`);
        for (const r of rows) add(r, cat.id, false);
      } catch (e: any) {
        failures.push(`${cat.id}/${cls}: ${e.message}`);
      }
      await sleep(1500);
    }
  }
  // UNESCO World Heritage Sites
  try {
    const rows = await sparql(`
SELECT ${fields} ?type WHERE {
  ?item wdt:P1435 wd:Q9259; wdt:P17 ?country; wdt:P625 ?coord; wikibase:sitelinks ?links.
  OPTIONAL { ?item wdt:P18 ?image. }
  ${optional}
}`);
    for (const r of rows) {
      if (found.has(qid(r.item.value))) found.get(qid(r.item.value))!.heritage = true;
      else add(r, /national park|nature|reserve|forest|lake|island|mountain|falls|reef|desert|canyon/i.test(r.desc?.value ?? '') ? 'natural' : 'historical', true);
    }
  } catch (e: any) {
    failures.push(`whs: ${e.message}`);
  }
  const list = [...found.values()];
  if (list.length < 500) throw new Error(`Only ${list.length} landmarks. ${failures.slice(0, 3).join('; ')}`);
  list.sort((a, b) => b.links - a.links);
  for (const l of list) {
    l.lat = Math.round(l.lat * 1e4) / 1e4;
    l.lon = Math.round(l.lon * 1e4) / 1e4;
  }
  const fetchedAt = now();
  writeJson('landmarks.json', { fetchedAt, landmarks: list } satisfies LandmarksFile);
  writeLandmarksTop(list, fetchedAt);
  if (failures.length) console.warn('\n  landmark warnings:', failures.join(' | '));
  return list.length;
}

// ───────────────────────── Climate normals (Open-Meteo, ERA5) ─────────────────────────
async function climate() {
  const extra = readJson<CountryExtraFile>('countries-extra.json');
  const prev = readJson<ClimateFile>('climate.json');
  const out: ClimateFile = { fetchedAt: now(), period: '2020–2024', countries: { ...(prev?.countries ?? {}) } };
  let done = 0;
  // Open-Meteo's free tier allows 10,000 weighted calls/day; 5 years of 3 daily variables weighs
  // about 130 calls, so each run fills at most 60 missing countries (≈7,800 calls). Normals do not
  // change, so the file completes itself over a few daily runs and then needs no more requests.
  const MAX_PER_RUN = Number(process.env.CLIMATE_MAX ?? 60);
  let failures = 0;
  // Fill the most visited countries first
  const ind = readJson<IndicatorsFile>('indicators.json');
  const arrivals = (iso3: string) => ind?.values[iso3]?.['ST.INT.ARVL']?.[0] ?? 0;
  const ordered = [...mainCountries].sort((a, b) => arrivals(b.iso3) - arrivals(a.iso3)).concat(countries.filter((c) => !mainCountries.includes(c)));
  for (const c of ordered) {
    if (out.countries[c.iso2]) continue; // normals do not change; only fill gaps
    if (done >= MAX_PER_RUN || failures >= 3) break;
    const e = extra?.countries[c.iso2];
    const lat = e?.capitalLat ?? c.latlng?.[0];
    const lon = e?.capitalLon ?? c.latlng?.[1];
    if (lat == null || lon == null) continue;
    try {
      const d = await get(
        `https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&start_date=2020-01-01&end_date=2024-12-31&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=GMT`,
        { tries: 2 },
      );
      const sums = Array.from({ length: 12 }, () => ({ tmax: 0, tmin: 0, p: 0, n: 0 }));
      d.daily.time.forEach((t: string, i: number) => {
        const m = Number(t.slice(5, 7)) - 1;
        const tx = d.daily.temperature_2m_max[i];
        const tn = d.daily.temperature_2m_min[i];
        const p = d.daily.precipitation_sum[i];
        if (tx == null || tn == null || p == null) return;
        sums[m].tmax += tx;
        sums[m].tmin += tn;
        sums[m].p += p;
        sums[m].n += 1;
      });
      const years = 5;
      out.countries[c.iso2] = {
        place: e?.capitalLat != null ? c.capital ?? c.name : `${c.name} (geographic centre)`,
        lat,
        lon,
        months: sums.map((s) => ({
          tmax: Math.round((s.tmax / s.n) * 10) / 10,
          tmin: Math.round((s.tmin / s.n) * 10) / 10,
          precip: Math.round(s.p / years),
        })),
      };
      done++;
    } catch (err: any) {
      failures++; // stop early when rate-limited instead of hammering the API
      console.warn(`\n  climate ${c.iso2}: ${err.message}`);
    }
    await sleep(700);
  }
  const n = Object.keys(out.countries).length;
  if (n === 0) throw new Error('No climate data could be fetched');
  writeJson('climate.json', out);
  return done;
}

// ───────────────────────── Trending (Wikipedia pageviews) ─────────────────────────
async function trending() {
  const extra = readJson<CountryExtraFile>('countries-extra.json');
  const lm = readJson<LandmarksFile>('landmarks.json');
  if (!extra) throw new Error('countries-extra.json is required first');
  const d = new Date();
  const m1 = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
  const m0 = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2, 1));
  const ymd = (x: Date) => `${x.getUTCFullYear()}${String(x.getUTCMonth() + 1).padStart(2, '0')}01`;
  const ym = (x: Date) => `${x.getUTCFullYear()}/${String(x.getUTCMonth() + 1).padStart(2, '0')}`;
  // Exact monthly views per article (two months in one request). Stops on repeated rate limiting.
  let errors = 0;
  const views = async (article: string): Promise<[number, number] | null> => {
    if (errors >= 5) return null;
    try {
      const data = await get(
        `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(article)}/monthly/${ymd(m0)}/${ymd(m1)}`,
        { tries: 1 },
      );
      const items: any[] = data.items ?? [];
      const prev = items.find((i) => i.timestamp.startsWith(ymd(m0)))?.views ?? 0;
      const cur = items.find((i) => i.timestamp.startsWith(ymd(m1)))?.views ?? 0;
      return [cur, prev];
    } catch {
      errors++;
      return null;
    } finally {
      await sleep(120);
    }
  };
  const countriesOut: TrendingFile['countries'] = [];
  for (const c of mainCountries) {
    const art = extra.countries[c.iso2]?.article;
    if (!art) continue;
    const v = await views(art);
    if (v && v[0] > 0) countriesOut.push({ iso2: c.iso2, views: v[0], previousViews: v[1] });
  }
  const attractions: TrendingFile['attractions'] = [];
  for (const l of (lm?.landmarks ?? []).filter((x) => x.article && x.image).slice(0, 250)) {
    const v = await views(l.article!);
    if (v && v[0] > 0) attractions.push({ id: l.id, views: v[0], previousViews: v[1] });
  }
  if (countriesOut.length < 50) throw new Error(`Only ${countriesOut.length} countries (rate limited?)`);
  writeJson('trending.json', { fetchedAt: now(), month: ym(m1), previousMonth: ym(m0), countries: countriesOut, attractions } satisfies TrendingFile);
  return countriesOut.length + attractions.length;
}

// ───────────────────────── Exchange rates (Frankfurter) ─────────────────────────
async function rates() {
  const list: any[] = await get('https://api.frankfurter.dev/v2/rates?base=USD');
  const currencies: any[] = await get('https://api.frankfurter.dev/v2/currencies');
  const out: Record<string, { rate: number; date: string }> = { USD: { rate: 1, date: list[0]?.date } };
  for (const r of list) if (typeof r.rate === 'number') out[r.quote] = { rate: r.rate, date: r.date };
  const names: Record<string, string> = {};
  for (const c of currencies) if (c.type === 'currency') names[c.iso_code] = c.name;
  const n = Object.keys(out).length;
  if (n < 30) throw new Error(`Only ${n} rates`);
  writeJson('rates.json', { fetchedAt: now(), base: 'USD', rates: out, names });
  return n;
}

// ───────────────────────── Run ─────────────────────────
const ALL: Record<string, { fn: () => Promise<number>; maxAgeDays?: number }> = {
  rates: { fn: rates },
  advisories: { fn: advisories },
  hazards: { fn: hazards },
  news: { fn: news },
  indicators: { fn: indicators, maxAgeDays: 7 },
  visa: { fn: visa, maxAgeDays: 1 },
  'countries-extra': { fn: countryExtra, maxAgeDays: 30 },
  landmarks: { fn: landmarks, maxAgeDays: 14 },
  climate: { fn: climate, maxAgeDays: 0.9 },
  trending: { fn: trending, maxAgeDays: 1 },
};

const args = process.argv.slice(2);
const force = args.includes('--force');
const selected = args.filter((a) => !a.startsWith('--'));
for (const [key, t] of Object.entries(ALL)) {
  if (selected.length && !selected.includes(key)) continue;
  if (!force && !selected.length && t.maxAgeDays && isFresh(key, t.maxAgeDays)) {
    console.log(`· ${key} is fresh, skipped`);
    continue;
  }
  await task(key, t.fn);
}
console.log('Done.');
