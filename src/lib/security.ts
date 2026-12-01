/*
 * Country and regional security assessment, derived only from official advisories.
 *
 * For each region (state/province) and each advisory publisher:
 *   - if the advisory names the region, that level applies (flagged "part of region" when qualified)
 *   - otherwise the publisher's level for the rest of the country applies
 * Classification uses the MOST CAUTIOUS publisher level.
 * Score = 70% × most cautious level score + 30% × mean of all publishers' level scores.
 * With no advisory data at all, the region is "Insufficient data" (grey), never "safe".
 */
import { LEVEL_LABEL, matchRegion, type AdvisoryRecord, type Level, type RegionMatch } from './sources/advisories';
import { LEVEL_SCORE } from './scoring';

export type SecurityClass = 'green' | 'yellow' | 'orange' | 'red' | 'grey';

export const CLASS_META: Record<SecurityClass, { label: string; color: string; text: string }> = {
  green: { label: 'Normal precautions', color: '#3F8F4F', text: '#fff' },
  yellow: { label: 'Increased caution', color: '#E0B53A', text: '#3b2a10' },
  orange: { label: 'High caution', color: '#E07B2E', text: '#fff' },
  red: { label: 'Critical concerns', color: '#B8322A', text: '#fff' },
  grey: { label: 'Insufficient data', color: '#A39B92', text: '#fff' },
};

export const levelToClass = (l: Level | null | undefined): SecurityClass => (l === 1 ? 'green' : l === 2 ? 'yellow' : l === 3 ? 'orange' : l === 4 ? 'red' : 'grey');

export interface SourceVerdict {
  source: 'uk' | 'us' | 'ca';
  publisher: string;
  level: Level;
  basis: 'named' | 'country-wide';
  partial: boolean;
  matches: RegionMatch[];
  url: string;
  updated: string | null;
}

export interface RegionAssessment {
  name: string;
  score: number | null;
  level: Level | null;
  cls: SecurityClass;
  partial: boolean;
  verdicts: SourceVerdict[];
  threats: string[];
}

const PUBLISHER = { uk: 'UK FCDO', us: 'US Department of State', ca: 'Government of Canada' } as const;

export function assessRegion(name: string, advisories: AdvisoryRecord[]): RegionAssessment {
  const verdicts: SourceVerdict[] = [];
  for (const a of advisories) {
    // Canada's index gives only a national level; its regional detail is not machine-readable,
    // so it is not applied to individual regions (shown at country level instead).
    if (a.source === 'ca') continue;
    const matches = matchRegion(name, a.regional);
    if (matches.length) {
      const level = Math.max(...matches.map((m) => m.level)) as Level;
      verdicts.push({ source: a.source, publisher: PUBLISHER[a.source], level, basis: 'named', partial: matches.every((m) => m.partial), matches, url: a.url, updated: a.updated });
    } else if (a.baselineLevel) {
      verdicts.push({ source: a.source, publisher: PUBLISHER[a.source], level: a.baselineLevel, basis: 'country-wide', partial: false, matches: [], url: a.url, updated: a.updated });
    }
  }
  if (!verdicts.length) return { name, score: null, level: null, cls: 'grey', partial: false, verdicts, threats: [] };
  const worst = Math.max(...verdicts.map((v) => v.level)) as Level;
  const mean = verdicts.reduce((s, v) => s + LEVEL_SCORE[v.level], 0) / verdicts.length;
  const score = Math.round(0.7 * LEVEL_SCORE[worst] + 0.3 * mean);
  const worstVerdicts = verdicts.filter((v) => v.level === worst);
  const threats = [...new Set(verdicts.flatMap((v) => v.matches.flatMap((m) => m.threats)))];
  return {
    name,
    score,
    level: worst,
    cls: levelToClass(worst),
    partial: worstVerdicts.every((v) => v.partial),
    verdicts,
    threats,
  };
}

/** Country-level classification from the most cautious national advisory */
export function assessCountry(advisories: AdvisoryRecord[]): { level: Level | null; cls: SecurityClass; score: number | null } {
  const levels = advisories.map((a) => a.level).filter((l): l is Level => !!l);
  if (!levels.length) return { level: null, cls: 'grey', score: null };
  const worst = Math.max(...levels) as Level;
  const mean = levels.reduce((s, l) => s + LEVEL_SCORE[l], 0) / levels.length;
  return { level: worst, cls: levelToClass(worst), score: Math.round(0.7 * LEVEL_SCORE[worst] + 0.3 * mean) };
}

export { LEVEL_LABEL };

/** Sentences from a text that mention the region, for evidence display */
export function sentencesMentioning(text: string, region: string, max = 6): string[] {
  const key = region.replace(/\b(State|Province|Region|Federal Capital Territory)\b/gi, '').trim();
  if (key.length < 3) return [];
  const re = new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
  return text
    .split(/\n|(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter((x) => x.length > 20)
    .filter((s) => re.test(s.replace(/\bniger delta\b/gi, '')))
    .slice(0, max);
}
