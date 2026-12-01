// Name normalisation used to match country and region names across sources
// (UK FCDO, US State Department, Canada, GDELT, geoBoundaries) that spell them differently.

export function normalizeName(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[‘’′`]/g, "'")
    .replace(/ /g, ' ')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\b(the|republic of|of)\b/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Suffixes administrative units commonly carry; stripped for region matching
const REGION_SUFFIXES =
  /\b(state|states|province|provinces|region|regions|governorate|department|district|county|prefecture|oblast|territory|federal capital territory|capital territory|division|municipality|emirate|parish|canton|voivodeship|autonomous community)\b/g;

export function normalizeRegion(input: string): string {
  return normalizeName(input).replace(REGION_SUFFIXES, ' ').replace(/\s+/g, ' ').trim();
}

// Names used by advisory publishers that do not match the dataset's common/official names
export const COUNTRY_ALIASES: Record<string, string> = {
  burma: 'MM',
  'burma myanmar': 'MM',
  'cote d ivoire': 'CI',
  'ivory coast': 'CI',
  'kyrgyz': 'KG',
  'kyrgyz republic': 'KG',
  gambia: 'GM',
  'democratic congo': 'CD',
  'democratic republic congo': 'CD',
  'congo democratic': 'CD',
  'dr congo': 'CD',
  'congo': 'CG',
  'congo brazzaville': 'CG',
  'congo kinshasa': 'CD',
  czechia: 'CZ',
  'czech': 'CZ',
  'north korea': 'KP',
  'korea north': 'KP',
  'south korea': 'KR',
  'korea south': 'KR',
  'cabo verde': 'CV',
  'cape verde': 'CV',
  'timor leste': 'TL',
  'east timor': 'TL',
  'federated states micronesia': 'FM',
  micronesia: 'FM',
  naoero: 'NR',
  'saint barthelemy': 'BL',
  'st barthelemy': 'BL',
  'french saint martin': 'MF',
  'st martin': 'MF',
  'sint maarten': 'SX',
  'st maarten': 'SX',
  'macau': 'MO',
  'macao': 'MO',
  'hong kong': 'HK',
  'palestinian territories': 'PS',
  'occupied palestinian territories': 'PS',
  'west bank': 'PS',
  gaza: 'PS',
  eswatini: 'SZ',
  swaziland: 'SZ',
  'vatican city': 'VA',
  'holy see': 'VA',
  'turkey': 'TR',
  turkiye: 'TR',
  'usa': 'US',
  'united states': 'US',
  'uk': 'GB',
  'united kingdom': 'GB',
  'st kitts and nevis': 'KN',
  'st lucia': 'LC',
  'st vincent and grenadines': 'VC',
  'saint vincent and grenadines': 'VC',
  'sao tome and principe': 'ST',
  'bonaire': 'BQ',
  'saba and sint eustatius': 'BQ',
  'bonaire st eustatius and saba': 'BQ',
  'russia': 'RU',
  'laos': 'LA',
  'vietnam': 'VN',
  'syria': 'SY',
  'iran': 'IR',
  'brunei': 'BN',
  'bolivia': 'BO',
  'venezuela': 'VE',
  'tanzania': 'TZ',
  'moldova': 'MD',
  'taiwan': 'TW',
  'bahamas': 'BS',
  'british virgin islands': 'VG',
  'us virgin islands': 'VI',
  'pitcairn island': 'PN',
  'st helena ascension and tristan da cunha': 'SH',
  'south georgia and south sandwich islands': 'GS',
  'falkland islands': 'FK',
  'french polynesia': 'PF',
  'new caledonia': 'NC',
  'wallis and futuna': 'WF',
  'reunion': 'RE',
  'mayotte': 'YT',
  'guadeloupe': 'GP',
  'martinique': 'MQ',
  'french guiana': 'GF',
  'curacao': 'CW',
  'aruba': 'AW',
  'kosovo': 'XK',
  'north macedonia': 'MK',
  'antarctica': 'AQ',
  'british antarctic territory': 'AQ',
  'british indian ocean territory': 'IO',
};
