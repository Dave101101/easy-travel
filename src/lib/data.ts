// Loaders for the snapshot files in /public/data.
// Each file carries its own fetchedAt date, which the UI shows as "last updated".
import type {
  AdvisoriesFile,
  ClimateFile,
  CountryExtraFile,
  HazardsFile,
  IndicatorsFile,
  LandmarksFile,
  MetaFile,
  NewsFile,
  TrendingFile,
  VisaFile,
} from './types';

export interface RatesFile {
  fetchedAt: string;
  base: 'USD';
  rates: Record<string, { rate: number; date: string }>;
  names: Record<string, string>;
}

export interface DataFiles {
  meta: MetaFile;
  indicators: IndicatorsFile;
  advisories: AdvisoriesFile;
  hazards: HazardsFile;
  news: NewsFile;
  visa: VisaFile;
  landmarks: LandmarksFile;
  'landmarks-top': LandmarksFile;
  'countries-extra': CountryExtraFile;
  climate: ClimateFile;
  trending: TrendingFile;
  rates: RatesFile;
}

export type DataKey = keyof DataFiles;

const BASE = import.meta.env.BASE_URL;
const inflight = new Map<string, Promise<any>>();

export function loadData<K extends DataKey>(key: K): Promise<DataFiles[K]> {
  let p = inflight.get(key);
  if (!p) {
    p = fetch(`${BASE}data/${key}.json`, { cache: 'no-cache' }).then(async (r) => {
      if (!r.ok) throw new Error(`The ${key} dataset is not available (${r.status}).`);
      const ct = r.headers.get('content-type') ?? '';
      if (!ct.includes('json')) throw new Error(`The ${key} dataset has not been generated yet.`);
      return r.json();
    });
    p.catch(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return p;
}

export const SOURCE_LABELS: Record<DataKey, { name: string; url: string; licence: string }> = {
  meta: { name: 'Snapshot status', url: '', licence: '' },
  indicators: { name: 'World Bank Open Data', url: 'https://data.worldbank.org', licence: 'CC BY 4.0' },
  advisories: { name: 'UK FCDO, US State Department, Government of Canada travel advisories', url: 'https://www.gov.uk/foreign-travel-advice', licence: 'OGL v3 / US public domain / OGL–Canada' },
  hazards: { name: 'GDACS (Global Disaster Alert and Coordination System)', url: 'https://www.gdacs.org', licence: 'Free public data (EC JRC / UN OCHA)' },
  news: { name: 'GDELT Project and publisher RSS feeds', url: 'https://www.gdeltproject.org', licence: 'Headlines and links only' },
  visa: { name: 'Passport Index dataset (Ilya Ilyankou)', url: 'https://github.com/ilyankou/passport-index-dataset', licence: 'MIT' },
  landmarks: { name: 'Wikidata and Wikimedia Commons', url: 'https://www.wikidata.org', licence: 'CC0 (data); images under individual licences' },
  'landmarks-top': { name: 'Wikidata and Wikimedia Commons (highlights)', url: 'https://www.wikidata.org', licence: 'CC0 (data); images under individual licences' },
  'countries-extra': { name: 'Wikidata', url: 'https://www.wikidata.org', licence: 'CC0' },
  climate: { name: 'Open-Meteo historical weather API (ERA5 reanalysis)', url: 'https://open-meteo.com', licence: 'CC BY 4.0' },
  trending: { name: 'Wikimedia pageviews API', url: 'https://wikimedia.org/api/rest_v1/', licence: 'CC0' },
  rates: { name: 'Frankfurter (central bank reference rates)', url: 'https://frankfurter.dev', licence: 'Free, open source' },
};
