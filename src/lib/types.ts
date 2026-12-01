// Shapes of the JSON snapshot files in /public/data, produced by scripts/snapshot.ts
import type { AdvisoryRecord } from './sources/advisories';
import type { IndicatorValues } from './indicators';

export interface SourceStatus {
  ok: boolean;
  fetchedAt: string | null; // last successful fetch
  attemptedAt: string;
  error?: string;
  records?: number;
}

export interface MetaFile {
  generatedAt: string;
  sources: Record<string, SourceStatus>;
}

export interface IndicatorsFile {
  fetchedAt: string;
  values: IndicatorValues;
}

export interface AdvisoriesFile {
  fetchedAt: string;
  countries: Record<string, { us?: AdvisoryRecord; uk?: AdvisoryRecord & { slug: string }; ca?: AdvisoryRecord }>;
}

export interface Hazard {
  id: string;
  type: string; // EQ, TC, FL, VO, DR, WF
  name: string;
  alert: 'Green' | 'Orange' | 'Red' | string;
  iso3: string[];
  from: string;
  to: string;
  lat: number;
  lon: number;
  url: string;
  severity?: string;
}

export interface HazardsFile {
  fetchedAt: string;
  events: Hazard[];
}

export interface Article {
  title: string;
  url: string;
  publisher: string;
  date: string; // ISO
  summary?: string;
  image?: string;
  categories: string[];
  country?: string; // ISO2 of the publishing country (GDELT) where known
  via: 'GDELT' | 'RSS';
}

export interface NewsFile {
  fetchedAt: string;
  articles: Article[];
}

export interface VisaFile {
  fetchedAt: string;
  datasetUpdated: string | null;
  source: string;
  destinations: string[]; // ISO2, column order
  passports: Record<string, string[]>; // ISO2 -> requirement token per destination
}

export interface Landmark {
  id: string; // Wikidata QID
  name: string;
  description: string;
  country: string; // ISO2
  category: string;
  image: string | null; // Commons file name
  lat: number;
  lon: number;
  links: number; // number of Wikipedia language editions (popularity proxy)
  article: string | null; // English Wikipedia title
  heritage: boolean; // UNESCO World Heritage designation
}

export interface LandmarksFile {
  fetchedAt: string;
  landmarks: Landmark[];
  /** per-country totals over the FULL directory (present in landmarks-top.json) */
  counts?: Record<string, { total: number; heritage: number }>;
}

export interface CountryExtra {
  qid: string;
  article: string | null;
  capitalQid?: string;
  capitalLat?: number;
  capitalLon?: number;
}

export interface CountryExtraFile {
  fetchedAt: string;
  countries: Record<string, CountryExtra>;
}

export interface ClimateMonth {
  tmax: number;
  tmin: number;
  precip: number; // mm per month (average)
}

export interface ClimateFile {
  fetchedAt: string;
  period: string;
  countries: Record<string, { place: string; lat: number; lon: number; months: ClimateMonth[] }>;
}

export interface TrendingFile {
  fetchedAt: string;
  month: string;
  previousMonth: string;
  countries: { iso2: string; views: number; previousViews: number }[];
  attractions: { id: string; views: number; previousViews: number }[];
}
