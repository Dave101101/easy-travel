// Seasonal guidance computed from 10-year climate normals (Open-Meteo / ERA5, capital city).
// Rule: a month is "comfortable" when the mean of daily highs and lows is 18–27 °C and
// average rainfall is below 100 mm. The score blends both; best months are those within
// 85% of the best month's score. This is a rule of thumb, not a forecast.
import type { ClimateMonth } from './types';
import { MONTHS } from './format';

export function monthComfort(m: ClimateMonth): number {
  const mean = (m.tmax + m.tmin) / 2;
  const t = mean >= 18 && mean <= 27 ? 1 : mean < 18 ? Math.max(0, 1 - (18 - mean) / 14) : Math.max(0, 1 - (mean - 27) / 9);
  const r = m.precip <= 60 ? 1 : m.precip >= 300 ? 0 : 1 - (m.precip - 60) / 240;
  return 0.6 * t + 0.4 * r;
}

export function bestMonths(months: ClimateMonth[]): { indices: number[]; label: string; scores: number[] } {
  const scores = months.map(monthComfort);
  const max = Math.max(...scores);
  const indices = scores.map((s, i) => [s, i] as const).filter(([s]) => s >= max * 0.85 && s > 0.35).map(([, i]) => i);
  return { indices, scores, label: rangeLabel(indices) };
}

export function rangeLabel(idx: number[]): string {
  if (!idx.length) return 'No clearly favourable season';
  if (idx.length === 12) return 'Year-round';
  if (idx.length >= 9) return `Year-round except ${Array.from({ length: 12 }, (_, i) => i).filter((i) => !idx.includes(i)).map((i) => MONTHS[i]).join(', ')}`;
  // group consecutive months (wrapping around December → January)
  const set = new Set(idx);
  const groups: number[][] = [];
  const visited = new Set<number>();
  for (const i of idx) {
    if (visited.has(i) || set.has((i + 11) % 12)) continue;
    const g: number[] = [];
    let j = i;
    while (set.has(j) && !visited.has(j)) {
      g.push(j);
      visited.add(j);
      j = (j + 1) % 12;
    }
    groups.push(g);
  }
  return groups.map((g) => (g.length === 1 ? MONTHS[g[0]] : `${MONTHS[g[0]]}–${MONTHS[g[g.length - 1]]}`)).join(', ');
}

export function climateSummary(months: ClimateMonth[]): string {
  const means = months.map((m) => (m.tmax + m.tmin) / 2);
  const annualRain = months.reduce((s, m) => s + m.precip, 0);
  const hottest = Math.max(...months.map((m) => m.tmax));
  const coldest = Math.min(...months.map((m) => m.tmin));
  const range = Math.max(...means) - Math.min(...means);
  const wettest = months.reduce((b, m, i) => (m.precip > months[b].precip ? i : b), 0);
  const kind =
    Math.min(...means) >= 18 ? (annualRain > 1500 ? 'Hot and humid tropical' : annualRain < 400 ? 'Hot and dry' : 'Warm tropical with wet and dry seasons')
      : Math.max(...means) < 10 ? 'Cold'
      : range > 18 ? 'Continental, with large seasonal swings'
      : annualRain < 400 ? 'Dry'
      : 'Temperate';
  return `${kind}. Average daily highs reach ${hottest.toFixed(0)} °C and lows fall to ${coldest.toFixed(0)} °C. About ${Math.round(annualRain)} mm of rain a year, wettest in ${MONTHS[wettest]}.`;
}
