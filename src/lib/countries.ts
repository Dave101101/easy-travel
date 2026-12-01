// Static country reference data, bundled locally (no runtime requests).
// Source: mledoze/countries via the `world-countries` package (ODbL 1.0) and
// IANA time zones via `countries-and-timezones` (MIT), compacted by scripts/build-countries.ts.
import raw from '../data/countries.json';
import { COUNTRY_ALIASES, normalizeName } from './names';

export interface Country {
  iso2: string;
  iso3: string;
  numeric: string;
  name: string;
  official: string;
  capital: string | null;
  region: string;
  subregion: string;
  continent: string;
  languages: string[];
  currencies: { code: string; name: string; symbol?: string }[];
  latlng: [number, number];
  area: number;
  flag: string;
  borders: string[]; // ISO3
  landlocked: boolean;
  independent: boolean;
  unMember: boolean;
  timezones: { name: string; utcOffset: string }[];
  callingCode: string | null;
  demonym: string | null;
  slug: string;
}

function continentOf(region: string, subregion: string): string {
  if (region === 'Americas') return subregion === 'South America' ? 'South America' : 'North America';
  if (region === 'Antarctic') return 'Antarctica';
  return region;
}

type Raw = (typeof raw)[number];

export const countries: Country[] = (raw as Raw[])
  .map(
    (c): Country => ({
      iso2: c.cca2,
      iso3: c.cca3,
      numeric: c.ccn3,
      name: c.name,
      official: c.official,
      capital: c.capital,
      region: c.region,
      subregion: c.subregion,
      continent: continentOf(c.region, c.subregion),
      languages: c.languages as string[],
      currencies: c.currencies as Country['currencies'],
      latlng: c.latlng as [number, number],
      area: c.area,
      flag: c.flag,
      borders: c.borders,
      landlocked: c.landlocked,
      independent: c.independent,
      unMember: c.unMember,
      timezones: c.timezones,
      callingCode: c.idd,
      demonym: c.demonym,
      slug: c.cca2.toLowerCase(),
    }),
  )
  .sort((a, b) => a.name.localeCompare(b.name));

export const byIso2 = new Map(countries.map((c) => [c.iso2, c]));
export const byIso3 = new Map(countries.map((c) => [c.iso3, c]));
export const byNumeric = new Map(countries.map((c) => [c.numeric, c]));

/** Countries and territories shown in directories (sovereign states, UN members and common destinations) */
export const mainCountries = countries.filter((c) => c.independent || c.unMember || ['TW', 'XK', 'PS', 'HK', 'MO'].includes(c.iso2));

const nameIndex = new Map<string, string>();
for (const c of raw as Raw[]) {
  nameIndex.set(normalizeName(c.name), c.cca2);
  nameIndex.set(normalizeName(c.official), c.cca2);
}
for (const c of raw as Raw[]) {
  for (const alt of c.altSpellings) {
    const k = normalizeName(alt);
    if (k.length > 3 && !nameIndex.has(k)) nameIndex.set(k, c.cca2);
  }
}
for (const [k, v] of Object.entries(COUNTRY_ALIASES)) nameIndex.set(normalizeName(k), v);

/** Resolve a country name written by any source to an ISO2 code */
export function iso2FromName(name: string): string | null {
  const k = normalizeName(name.replace(/travel advisory/i, ''));
  return nameIndex.get(k) ?? null;
}

export function getCountry(code: string | undefined | null): Country | undefined {
  if (!code) return undefined;
  const up = code.toUpperCase();
  return byIso2.get(up) ?? byIso3.get(up);
}

export const CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'] as const;

/** Wikipedia article title for a country (fallback when Wikidata has none) */
export function wikiTitle(c: Country): string {
  const special: Record<string, string> = {
    GE: 'Georgia_(country)',
    IE: 'Republic_of_Ireland',
    CG: 'Republic_of_the_Congo',
    CD: 'Democratic_Republic_of_the_Congo',
    GM: 'The_Gambia',
    BS: 'The_Bahamas',
    PS: 'State_of_Palestine',
    FM: 'Federated_States_of_Micronesia',
    VA: 'Vatican_City',
    CI: 'Ivory_Coast',
    CV: 'Cape_Verde',
    TL: 'East_Timor',
    MM: 'Myanmar',
  };
  return special[c.iso2] ?? c.name.replace(/ /g, '_');
}
