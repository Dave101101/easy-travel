// Shared catalogues: news categories and landmark categories.

export interface NewsCategory {
  id: string;
  label: string;
  /** GDELT DOC 2.0 query fragment (OR terms must be wrapped in parentheses) */
  gdelt: string;
  /** Keyword rule used to tag RSS items and filter articles client-side */
  match: RegExp;
}

export const NEWS_CATEGORIES: NewsCategory[] = [
  { id: 'politics', label: 'Politics', gdelt: '(election OR parliament OR president OR "prime minister" OR opposition)', match: /\b(election|parliament|president|prime minister|senate|opposition|minister|vote|lawmakers?|cabinet)\b/i },
  { id: 'security', label: 'Security', gdelt: '(terrorism OR kidnapping OR "security forces" OR militants OR insurgents OR gunmen)', match: /\b(attack|terror\w*|kidnap\w*|militants?|insurgen\w*|gunmen|bandits?|shooting|bomb\w*|security forces|troops|killed)\b/i },
  { id: 'business', label: 'Business', gdelt: '(company OR merger OR earnings OR startup OR investors)', match: /\b(compan(y|ies)|merger|earnings|startup|investors?|shares|stock|market|ceo|profit)\b/i },
  { id: 'economy', label: 'Economy', gdelt: '(economy OR inflation OR "central bank" OR "interest rates" OR recession)', match: /\b(econom\w*|inflation|central bank|interest rates?|gdp|recession|currency|tariffs?|budget|debt)\b/i },
  { id: 'entertainment', label: 'Entertainment', gdelt: '(film OR music OR celebrity OR concert OR "box office")', match: /\b(film|movie|music|celebrity|concert|album|actor|actress|festival|box office|award)\b/i },
  { id: 'technology', label: 'Technology', gdelt: '("artificial intelligence" OR cybersecurity OR smartphone OR software OR semiconductor)', match: /\b(technology|tech|artificial intelligence|\bai\b|cyber\w*|smartphone|software|semiconductor|chip|app|internet)\b/i },
  { id: 'tourism', label: 'Tourism', gdelt: '(tourism OR tourists OR "travel industry" OR visitors OR hotels)', match: /\b(touris\w*|travel\w*|visitors?|hotels?|resort|holiday|vacation|visa)\b/i },
  { id: 'disasters', label: 'Natural disasters', gdelt: '(earthquake OR flood OR hurricane OR cyclone OR wildfire OR landslide)', match: /\b(earthquake|flood\w*|hurricane|cyclone|typhoon|wildfire|landslide|tsunami|volcan\w*|drought|storm)\b/i },
  { id: 'transport', label: 'Transportation', gdelt: '(airport OR flights OR airline OR railway OR "road crash")', match: /\b(airport|flights?|airlines?|railway|train|road|traffic|port|ferry|aviation|strike)\b/i },
  { id: 'international', label: 'International relations', gdelt: '(diplomacy OR "foreign minister" OR summit OR sanctions OR "united nations")', match: /\b(diplomac\w*|foreign minister|summit|sanctions|united nations|\bun\b|treaty|embassy|bilateral|ambassador)\b/i },
];

export function categorize(text: string): string[] {
  return NEWS_CATEGORIES.filter((c) => c.match.test(text)).map((c) => c.id);
}

export interface LandmarkCategory {
  id: string;
  label: string;
  /** Wikidata classes (P31 instance of) */
  classes: string[];
  /** Minimum number of Wikipedia language editions for the global snapshot */
  minLinks: number;
}

export const LANDMARK_CATEGORIES: LandmarkCategory[] = [
  { id: 'historical', label: 'Historical landmarks', classes: ['Q839954', 'Q23413', 'Q16560', 'Q57821', 'Q4989906', 'Q1081138'], minLinks: 20 },
  { id: 'beaches', label: 'Beaches', classes: ['Q40080'], minLinks: 6 },
  { id: 'mountains', label: 'Mountains', classes: ['Q8502', 'Q8072'], minLinks: 30 },
  { id: 'waterfalls', label: 'Waterfalls', classes: ['Q34038'], minLinks: 12 },
  { id: 'museums', label: 'Museums', classes: ['Q33506', 'Q207694'], minLinks: 25 },
  { id: 'religious', label: 'Religious landmarks', classes: ['Q16970', 'Q32815', 'Q44539', 'Q2977', 'Q842402', 'Q5393308', 'Q44613'], minLinks: 25 },
  { id: 'natural', label: 'Natural wonders', classes: ['Q23397', 'Q35509', 'Q150784', 'Q35666', 'Q184358', 'Q8514'], minLinks: 30 },
  { id: 'parks', label: 'National parks', classes: ['Q46169'], minLinks: 15 },
  { id: 'architecture', label: 'Architectural attractions', classes: ['Q12518', 'Q12280', 'Q11303', 'Q483453', 'Q174782'], minLinks: 25 },
  { id: 'cultural', label: 'Cultural destinations', classes: ['Q570116', 'Q1107656', 'Q24354', 'Q22698'], minLinks: 20 },
];

export const LANDMARK_CATEGORY_BY_ID = new Map(LANDMARK_CATEGORIES.map((c) => [c.id, c]));
