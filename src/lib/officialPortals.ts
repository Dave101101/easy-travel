// Official government immigration / e-visa portals.
// Editorial list, compiled 1 December 2026 from official government domains. Links are not checked
// automatically; the UI labels them as such and always also links to official government travel
// advice (UK FCDO entry-requirements pages, Canada travel.gc.ca), which are maintained by governments.

const SCHENGEN = ['AT', 'BE', 'BG', 'CH', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IS', 'IT', 'LI', 'LT', 'LU', 'LV', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK'];

export const OFFICIAL_PORTALS: Record<string, { name: string; url: string }> = {
  US: { name: 'US Department of State – Visas', url: 'https://travel.state.gov/content/travel/en/us-visas.html' },
  GB: { name: 'GOV.UK – Check if you need a UK visa', url: 'https://www.gov.uk/check-uk-visa' },
  CA: { name: 'Immigration, Refugees and Citizenship Canada – Visit Canada', url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada.html' },
  AU: { name: 'Australian Department of Home Affairs – Visa finder', url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-finder' },
  NZ: { name: 'Immigration New Zealand', url: 'https://www.immigration.govt.nz/new-zealand-visas' },
  IE: { name: 'Irish Immigration Service', url: 'https://www.irishimmigration.ie/' },
  IN: { name: 'Indian Visa Online (Government of India)', url: 'https://indianvisaonline.gov.in/' },
  KE: { name: 'Kenya Electronic Travel Authorisation', url: 'https://www.etakenya.go.ke/' },
  NG: { name: 'Nigeria Immigration Service', url: 'https://immigration.gov.ng/' },
  ZA: { name: 'South Africa Department of Home Affairs', url: 'https://www.dha.gov.za/' },
  GH: { name: 'Ghana Immigration Service', url: 'https://gis.gov.gh/' },
  RW: { name: 'Rwanda Directorate General of Immigration and Emigration', url: 'https://www.migration.gov.rw/' },
  TZ: { name: 'Tanzania Immigration – Electronic Visa', url: 'https://visa.immigration.go.tz/' },
  UG: { name: 'Uganda Electronic Visa/Permit Application System', url: 'https://visas.immigration.go.ug/' },
  ET: { name: 'Ethiopia e-Visa', url: 'https://www.evisa.gov.et/' },
  ZW: { name: 'Zimbabwe e-Visa', url: 'https://www.evisa.gov.zw/' },
  EG: { name: 'Egypt e-Visa portal', url: 'https://visa2egypt.gov.eg/' },
  TR: { name: 'Republic of Türkiye e-Visa', url: 'https://www.evisa.gov.tr/' },
  AE: { name: 'UAE Federal Authority for Identity, Citizenship, Customs & Port Security', url: 'https://icp.gov.ae/' },
  SG: { name: 'Singapore Immigration & Checkpoints Authority', url: 'https://www.ica.gov.sg/' },
  MY: { name: 'Immigration Department of Malaysia', url: 'https://www.imi.gov.my/' },
  TH: { name: 'Thailand e-Visa', url: 'https://www.thaievisa.go.th/' },
  VN: { name: 'Viet Nam e-Visa (Immigration Department)', url: 'https://evisa.gov.vn/' },
  JP: { name: 'Ministry of Foreign Affairs of Japan – Visa', url: 'https://www.mofa.go.jp/j_info/visit/visa/index.html' },
  KR: { name: 'Korea Electronic Travel Authorization (K-ETA)', url: 'https://www.k-eta.go.kr/' },
  ID: { name: 'Indonesia e-Visa (Directorate General of Immigration)', url: 'https://evisa.imigrasi.go.id/' },
  LK: { name: 'Sri Lanka Electronic Travel Authorization', url: 'https://www.eta.gov.lk/' },
  KH: { name: 'Cambodia e-Visa (Ministry of Foreign Affairs)', url: 'https://www.evisa.gov.kh/' },
  GE: { name: 'Georgia e-Visa portal', url: 'https://www.evisa.gov.ge/' },
  AZ: { name: 'Azerbaijan ASAN Visa', url: 'https://evisa.gov.az/' },
  AM: { name: 'Armenia e-Visa (Ministry of Foreign Affairs)', url: 'https://evisa.mfa.am/' },
  UZ: { name: 'Uzbekistan e-Visa', url: 'https://e-visa.gov.uz/' },
  BR: { name: 'Brazil Ministry of Foreign Affairs – Visas', url: 'https://www.gov.br/mre/en/subjects/visas' },
  MX: { name: 'Instituto Nacional de Migración (Mexico)', url: 'https://www.inm.gob.mx/' },
  PH: { name: 'Philippine Bureau of Immigration', url: 'https://immigration.gov.ph/' },
  NP: { name: 'Nepal Department of Immigration', url: 'https://www.immigration.gov.np/' },
};

for (const c of SCHENGEN) {
  OFFICIAL_PORTALS[c] ??= { name: 'European Commission – Schengen visa policy', url: 'https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy_en' };
}

export function officialLinks(iso2: string, ukSlug?: string, caUrl?: string): { name: string; url: string; kind: 'portal' | 'advice' }[] {
  const out: { name: string; url: string; kind: 'portal' | 'advice' }[] = [];
  const p = OFFICIAL_PORTALS[iso2];
  if (p) out.push({ ...p, kind: 'portal' });
  if (ukSlug) out.push({ name: 'UK FCDO – Entry requirements', url: `https://www.gov.uk/foreign-travel-advice/${ukSlug}/entry-requirements`, kind: 'advice' });
  if (caUrl) out.push({ name: 'Government of Canada – Entry and exit requirements', url: `${caUrl}#entry-exit`, kind: 'advice' });
  return out;
}
