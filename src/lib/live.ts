// Live requests made directly from the browser to free, keyless APIs that allow it (CORS).
// Every call goes through cachedLive(): fresh cache first, then live, then stale cache with a notice.
import { cachedLive, fetchJson, type LiveResult } from './cache';
import type { Article } from './types';
import { NEWS_CATEGORIES } from './catalog';
import { iso2FromName } from './countries';

const HOUR = 3600_000;

// ───────────── Exchange rates: Frankfurter v2 ─────────────
export interface Rates {
  base: string;
  date: string;
  rates: Record<string, number>;
}

export function liveRates(): Promise<LiveResult<Rates>> {
  return cachedLive('fx:USD', 6 * HOUR, async () => {
    const list = await fetchJson<{ date: string; quote: string; rate: number }[]>('https://api.frankfurter.dev/v2/rates?base=USD');
    if (!Array.isArray(list) || list.length < 20) throw new Error('Unexpected exchange-rate response');
    const rates: Record<string, number> = { USD: 1 };
    let date = '';
    for (const r of list) {
      rates[r.quote] = r.rate;
      if (r.date > date) date = r.date;
    }
    return { base: 'USD', date, rates };
  });
}

// ───────────── Weather: Open-Meteo forecast ─────────────
export interface Weather {
  current: { time: string; temperature: number; apparent: number; humidity: number; precipitation: number; code: number; wind: number };
  daily: { date: string; code: number; tmax: number; tmin: number; precip: number; precipProb: number | null }[];
  timezone: string;
}

export function liveWeather(lat: number, lon: number): Promise<LiveResult<Weather>> {
  return cachedLive(`wx:${lat.toFixed(2)},${lon.toFixed(2)}`, HOUR, async () => {
    const d = await fetchJson<any>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max&timezone=auto&forecast_days=7`,
    );
    return {
      timezone: d.timezone,
      current: {
        time: d.current.time,
        temperature: d.current.temperature_2m,
        apparent: d.current.apparent_temperature,
        humidity: d.current.relative_humidity_2m,
        precipitation: d.current.precipitation,
        code: d.current.weather_code,
        wind: d.current.wind_speed_10m,
      },
      daily: d.daily.time.map((t: string, i: number) => ({
        date: t,
        code: d.daily.weather_code[i],
        tmax: d.daily.temperature_2m_max[i],
        tmin: d.daily.temperature_2m_min[i],
        precip: d.daily.precipitation_sum[i],
        precipProb: d.daily.precipitation_probability_max?.[i] ?? null,
      })),
    };
  });
}

export const WEATHER_CODES: Record<number, string> = {
  0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Rime fog',
  51: 'Light drizzle', 53: 'Drizzle', 55: 'Dense drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle',
  61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain',
  71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Rain showers', 81: 'Rain showers', 82: 'Violent rain showers',
  85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with heavy hail',
};

// ───────────── News: GDELT DOC 2.0 (max 1 request / 5 s per user) ─────────────
let gdeltChain: Promise<unknown> = Promise.resolve();
let lastGdelt = 0;
function gdeltQueue<T>(fn: () => Promise<T>): Promise<T> {
  const run = gdeltChain.then(async () => {
    const wait = Math.max(0, lastGdelt + 5500 - Date.now());
    if (wait) await new Promise((r) => setTimeout(r, wait));
    lastGdelt = Date.now();
    return fn();
  });
  gdeltChain = run.catch(() => undefined);
  return run;
}

function gdeltDate(s: string): string {
  const m = s?.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : s;
}

export function liveCountryNews(countryName: string, categoryId?: string): Promise<LiveResult<Article[]>> {
  const cat = NEWS_CATEGORIES.find((c) => c.id === categoryId);
  const term = countryName.includes(' ') ? `"${countryName}"` : countryName;
  const query = `${term} ${cat ? cat.gdelt : ''} sourcelang:english`.replace(/\s+/g, ' ').trim();
  return cachedLive(`news:${countryName}:${categoryId ?? 'all'}`, 30 * 60_000, () =>
    gdeltQueue(async () => {
      const res = await fetch(
        `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=artlist&maxrecords=50&format=json&sort=datedesc&timespan=7d`,
        { signal: AbortSignal.timeout(25_000) },
      );
      if (res.status === 429) throw new Error('GDELT rate limit reached, try again shortly');
      if (!res.ok) throw new Error(`GDELT responded ${res.status}`);
      const text = await res.text();
      let data: any;
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error('GDELT returned an unexpected response');
      }
      const seen = new Set<string>();
      return (data.articles ?? [])
        .filter((a: any) => {
          const k = String(a.title).toLowerCase().slice(0, 60);
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .map(
          (a: any): Article => ({
            title: String(a.title).trim(),
            url: a.url,
            publisher: a.domain,
            date: gdeltDate(a.seendate),
            image: a.socialimage || undefined,
            categories: cat ? [cat.id] : [],
            country: iso2FromName(a.sourcecountry ?? '') ?? undefined,
            via: 'GDELT',
          }),
        );
    }),
  );
}

// ───────────── Wikipedia summaries (CC BY-SA) ─────────────
export interface WikiSummary {
  title: string;
  extract: string;
  url: string;
  thumbnail?: string;
  image?: string;
}

/**
 * First existing article among candidate titles, in ONE request to the MediaWiki action API
 * (which, unlike the REST API, sends CORS headers even for missing pages).
 */
export function liveWikiFirst(titles: string[]): Promise<LiveResult<WikiSummary | null>> {
  const list = titles.map((t) => t.replace(/_/g, ' ')).slice(0, 10);
  return cachedLive(`wiki2:${list.join('|')}`, 7 * 24 * HOUR, async () => {
    const url = `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=extracts|pageimages|info&inprop=url&exintro=1&explaintext=1&exsentences=6&piprop=thumbnail|original&pithumbsize=640&titles=${encodeURIComponent(list.join('|'))}`;
    const d = await fetchJson<any>(url);
    const pages: any[] = d.query?.pages ?? [];
    // map requested title -> resolved title (normalisation and redirects)
    const resolve = (t: string) => {
      let x = t;
      for (const n of d.query?.normalized ?? []) if (n.from === x) x = n.to;
      for (const r of d.query?.redirects ?? []) if (r.from === x) x = r.to;
      return x;
    };
    for (const t of list) {
      const p = pages.find((pg) => pg.title === resolve(t));
      if (p && !p.missing && p.extract && p.extract.length > 80 && !/may refer to/i.test(p.extract)) {
        return { title: p.title, extract: p.extract, url: p.fullurl ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title)}`, thumbnail: p.thumbnail?.source, image: p.original?.source };
      }
    }
    return null;
  });
}

export function liveWikiSummary(title: string): Promise<LiveResult<WikiSummary | null>> {
  return liveWikiFirst([title]);
}

// ───────────── Wikidata entity facts (CC0) ─────────────
export interface EntityFacts {
  openingHours: string[];
  fees: { amount: number; unit: string }[];
  inception: string | null;
  website: string | null;
  heritage: boolean;
}

export function liveEntityFacts(qid: string): Promise<LiveResult<EntityFacts>> {
  return cachedLive(`wd:${qid}`, 7 * 24 * HOUR, async () => {
    const d = await fetchJson<any>(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`);
    const e = d.entities?.[qid] ?? Object.values(d.entities ?? {})[0];
    const claims = e?.claims ?? {};
    const vals = (p: string) => (claims[p] ?? []).map((c: any) => c.mainsnak?.datavalue?.value).filter(Boolean);
    const unitName = (u: string) => {
      const id = u?.split('/').pop();
      const map: Record<string, string> = { Q4917: 'USD', Q4916: 'EUR', Q25224: 'GBP', Q8146: 'JPY', Q1104069: 'CAD', Q259502: 'AUD', Q181907: 'ZAR', Q203567: 'NGN', Q80524: 'INR', Q39099: 'CNY', Q25344: 'CHF', Q173117: 'BRL', Q4730: 'MXN', Q172872: 'TRY', Q199462: 'EGP', Q202040: 'KES' };
      return (id && map[id]) || '';
    };
    return {
      openingHours: vals('P3025').map((v: any) => (typeof v === 'string' ? v : v.text ?? '')).filter(Boolean),
      fees: vals('P2555')
        .map((v: any) => ({ amount: Number(v.amount), unit: unitName(v.unit) }))
        .filter((f: any) => !Number.isNaN(f.amount)),
      inception: vals('P571')[0]?.time?.replace(/^\+/, '').slice(0, 4) ?? null,
      website: vals('P856')[0] ?? null,
      heritage: vals('P1435').some((v: any) => v.id === 'Q9259'),
    };
  });
}

// ───────────── Wikimedia Commons image credit ─────────────
export interface ImageCredit {
  artist: string;
  licence: string;
  licenceUrl?: string;
  page: string;
}

export function liveImageCredit(file: string): Promise<LiveResult<ImageCredit>> {
  return cachedLive(`commons:${file}`, 30 * 24 * HOUR, async () => {
    const d = await fetchJson<any>(
      `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent('File:' + file)}&prop=imageinfo&iiprop=extmetadata&format=json&origin=*`,
    );
    const page: any = Object.values(d.query?.pages ?? {})[0];
    const m = page?.imageinfo?.[0]?.extmetadata ?? {};
    const strip = (s?: string) => (s ?? '').replace(/<[^>]+>/g, '').trim();
    return {
      artist: strip(m.Artist?.value) || 'Unknown author',
      licence: strip(m.LicenseShortName?.value) || 'See file page',
      licenceUrl: m.LicenseUrl?.value,
      page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`,
    };
  });
}

export function commonsImage(file: string | null | undefined, width = 640): string | null {
  if (!file) return null;
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
}

// ───────────── GOV.UK travel advice (full text, OGL v3) ─────────────
export interface UkAdvicePart {
  slug: string;
  title: string;
  body: string;
}

export function liveUkAdvice(slug: string): Promise<LiveResult<{ updated: string; parts: UkAdvicePart[]; change: string }>> {
  return cachedLive(`uk:${slug}`, 6 * HOUR, async () => {
    const d = await fetchJson<any>(`https://www.gov.uk/api/content/foreign-travel-advice/${slug}`);
    return {
      updated: d.public_updated_at,
      change: d.details?.change_description ?? '',
      parts: (d.details?.parts ?? []).map((p: any) => ({ slug: p.slug, title: p.title, body: p.body })),
    };
  });
}

// ───────────── Sub-national boundaries: geoBoundaries (gbOpen) ─────────────
export interface BoundaryMeta {
  name: string; // canonical unit name, e.g. "State"
  count: number;
  licence: string;
  source: string;
  year: string;
  url: string;
}

export async function liveAdmin1(iso3: string): Promise<{ meta: BoundaryMeta; geojson: GeoJSON.FeatureCollection }> {
  const metaRes = await cachedLive(`gb:${iso3}`, 30 * 24 * HOUR, async () => {
    const m = await fetchJson<any>(`https://www.geoboundaries.org/api/current/gbOpen/${iso3}/ADM1/`);
    return {
      name: m.boundaryCanonical || 'Region',
      count: Number(m.admUnitCount),
      licence: m.boundaryLicense,
      source: m.boundarySource,
      year: m.boundaryYearRepresented,
      url: m.simplifiedGeometryGeoJSON || m.gjDownloadURL,
    } satisfies BoundaryMeta;
  });
  const geojson = await fetchJson<GeoJSON.FeatureCollection>(metaRes.data.url, { timeoutMs: 60_000 });
  return { meta: metaRes.data, geojson };
}
