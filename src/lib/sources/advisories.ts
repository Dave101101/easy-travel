// Parsers for official government travel advisories.
// Used both by the snapshot script (Node) and the browser.
//  - UK FCDO: GOV.UK Content API (Open Government Licence v3.0)
//  - US State Department: cadataapi.state.gov (US Government work, public domain)
//  - Government of Canada: travel advice open data (Open Government Licence – Canada)

export type Level = 1 | 2 | 3 | 4;

export const LEVEL_LABEL: Record<Level, string> = {
  1: 'Normal precautions',
  2: 'Increased caution',
  3: 'High caution',
  4: 'Critical concerns',
};

/** A passage of an advisory that applies a level to named areas */
export interface RegionalMention {
  level: Level;
  text: string;
  threats: string[];
}

export interface AdvisoryRecord {
  source: 'us' | 'uk' | 'ca';
  level: Level | null;
  /** The publisher's own wording for the level */
  label: string;
  /** Level that applies to areas the advisory does not single out */
  baselineLevel: Level | null;
  updated: string | null;
  url: string;
  regional: RegionalMention[];
  hasRegional: boolean;
}

export const THREAT_KEYWORDS: Record<string, RegExp> = {
  Terrorism: /terror/i,
  Kidnapping: /kidnap|hostage/i,
  Crime: /\bcrime|criminal|robbery|banditry|bandit/i,
  'Civil unrest': /unrest|protest|demonstration|riot/i,
  'Armed conflict': /armed conflict|military|insurgen|militan|armed group|war\b|fighting/i,
  'Political violence': /political violence|election violence|coup/i,
  'Communal violence': /communal|intercommunal|farmers and herders|ethnic violence/i,
  Piracy: /piracy|maritime/i,
  Landmines: /landmine|unexploded/i,
  'Natural hazards': /earthquake|flood|cyclone|hurricane|volcan|wildfire|typhoon/i,
  'Health risks': /health|disease|outbreak|cholera|malaria|ebola/i,
};

export function detectThreats(text: string): string[] {
  return Object.entries(THREAT_KEYWORDS)
    .filter(([, re]) => re.test(text))
    .map(([k]) => k);
}

const ENTITIES: Record<string, string> = { '&amp;': '&', '&nbsp;': ' ', '&quot;': '"', '&#39;': "'", '&rsquo;': '’', '&lsquo;': '‘', '&ldquo;': '“', '&rdquo;': '”', '&ndash;': '–', '&mdash;': '—', '&lt;': '<', '&gt;': '>' };
export function decodeEntities(s: string): string {
  return s.replace(/&[a-z#0-9]+;/gi, (m) => {
    if (ENTITIES[m]) return ENTITIES[m];
    const n = m.match(/^&#(x?)([0-9a-f]+);$/i);
    if (n) return String.fromCodePoint(parseInt(n[2], n[1] ? 16 : 10));
    return m;
  });
}

export function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

// ───────────────────────── UK FCDO ─────────────────────────

export function ukCountryLevel(alertStatus: string[]): Level {
  if (alertStatus.includes('avoid_all_travel_to_whole_country')) return 4;
  if (alertStatus.includes('avoid_all_but_essential_travel_to_whole_country')) return 3;
  if (alertStatus.some((s) => s.includes('parts'))) return 2;
  return 1;
}

export function ukLabel(alertStatus: string[]): string {
  if (alertStatus.includes('avoid_all_travel_to_whole_country')) return 'FCDO advises against all travel to the whole country';
  if (alertStatus.includes('avoid_all_but_essential_travel_to_whole_country')) return 'FCDO advises against all but essential travel to the whole country';
  if (alertStatus.includes('avoid_all_travel_to_parts')) return 'FCDO advises against all travel to parts of the country';
  if (alertStatus.includes('avoid_all_but_essential_travel_to_parts')) return 'FCDO advises against all but essential travel to parts of the country';
  return 'No FCDO advice against travel';
}

/** Extract the areas listed in the FCDO "Warnings and insurance" page */
export function parseUkRegional(html: string): RegionalMention[] {
  const out: RegionalMention[] = [];
  let level: Level | null = null;
  const re = /<(p|li|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const tag = m[1].toLowerCase();
    const text = stripTags(m[2]);
    if (tag === 'h2') {
      level = /advises against/i.test(text) ? level : null;
      continue;
    }
    if (tag === 'h3') continue;
    if (tag === 'p') {
      const lower = text.toLowerCase();
      let found: Level | null = null;
      if (lower.includes('advises against all but essential travel')) found = 3;
      else if (lower.includes('advises against all travel')) found = 4;
      if (found) {
        level = found;
        const rest = text.replace(/^.*?advises against all (but essential )?travel( to)?/i, '').trim();
        if (rest && rest !== ':' && rest.length > 3) out.push({ level, text: text, threats: detectThreats(text) });
      }
      continue;
    }
    if (tag === 'li' && level) out.push({ level, text, threats: detectThreats(text) });
  }
  return out;
}

// ───────────────────────── US State Department ─────────────────────────

export function usLevelFromTitle(title: string): Level | null {
  const m = title.match(/Level\s*([1-4])/i);
  return m ? (Number(m[1]) as Level) : null;
}

export function usLabelFromTitle(title: string): string {
  const m = title.match(/Level\s*[1-4]\s*:\s*(.+)$/i);
  return m ? m[1].trim() : title;
}

export function htmlToLines(html: string): string[] {
  return decodeEntities(
    html
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\/(p|li|h\d|div)>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

/** Extract "Do Not Travel to / Reconsider Travel to / Exercise Increased Caution in" lists */
export function parseUsRegional(summaryHtml: string): RegionalMention[] {
  const lines = htmlToLines(summaryHtml);
  const out: RegionalMention[] = [];
  let level: Level | null = null;
  for (const line of lines) {
    const head = line.match(/^(do not travel|reconsider travel|exercise increased caution)\b(.*)$/i);
    if (head && line.length < 140) {
      const h = head[1].toLowerCase();
      level = h.startsWith('do not') ? 4 : h.startsWith('reconsider') ? 3 : 2;
      const rest = head[2].replace(/^\s*(to|in)\s*:?/i, '').trim();
      // e.g. "Do Not Travel to the Sahel region due to terrorism" on one line
      if (rest.length > 3 && /due to/i.test(rest)) out.push({ level, text: line, threats: detectThreats(rest) });
      continue;
    }
    if (!level) continue;
    if (/due to/i.test(line) && line.length < 600) {
      const why = line.split(/due to/i)[1] ?? '';
      out.push({ level, text: line, threats: detectThreats(why) });
    } else if (line.length > 300) {
      level = null; // left the list, back into narrative text
    }
  }
  return out;
}

// ───────────────────────── Canada ─────────────────────────

export function caLevel(state: number): Level {
  return (Math.min(3, Math.max(0, state)) + 1) as Level;
}
export const CA_LABEL: Record<number, string> = {
  0: 'Take normal security precautions',
  1: 'Exercise a high degree of caution',
  2: 'Avoid non-essential travel',
  3: 'Avoid all travel',
};

// ───────────────────────── Regional matching ─────────────────────────

import { normalizeName, normalizeRegion } from '../names';

const PARTIAL_RE = /\b(northern|southern|eastern|western|central|north|south|east|west|parts?|areas?|riverine|non riverine|border|within \d+|except|exception|outside|rural|coastal)\b/i;

/** Remove phrases that would cause false matches, e.g. "border with Niger", "Niger Delta" */
function cleanForMatching(text: string): string {
  return normalizeName(text)
    .replace(/\bborders? with [a-z ]+?(?=( and | or |,|$))/g, ' ')
    .replace(/\bniger delta\b/g, ' ');
}

export interface RegionMatch {
  level: Level;
  text: string;
  threats: string[];
  partial: boolean;
}

/** Which advisory passages name this region? */
export function matchRegion(regionName: string, mentions: RegionalMention[]): RegionMatch[] {
  const key = normalizeRegion(regionName);
  if (!key || key.length < 3) return [];
  const re = new RegExp(`(^| )${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( |$)`);
  const out: RegionMatch[] = [];
  for (const m of mentions) {
    const cleaned = cleanForMatching(m.text);
    if (!re.test(cleaned)) continue;
    // "partial" if a qualifier directly precedes the name, e.g. "northern Adamawa" or "riverine areas of Delta"
    // and "Rivers states (with the exception of Port Harcourt)"
    const idx = cleaned.search(re);
    const before = cleaned.slice(0, idx);
    const after = cleaned.slice(idx + key.length + 1, idx + key.length + 40);
    const partial = PARTIAL_RE.test(before) || /^\s*(states?|provinces?|regions?)?\s*(with (the )?exception|except)/.test(after);
    out.push({ level: m.level, text: m.text, threats: m.threats, partial });
  }
  return out;
}
