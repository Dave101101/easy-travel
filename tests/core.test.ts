import { describe, expect, it } from 'vitest';
import uk from './fixtures/uk-nigeria-warnings.json';
import us from './fixtures/us-nigeria.json';
import ngaRegions from './fixtures/nga-adm1-names.json';
import { parseUkRegional, parseUsRegional, ukCountryLevel, usLevelFromTitle, caLevel, type AdvisoryRecord } from '../src/lib/sources/advisories';
import { assessRegion, assessCountry } from '../src/lib/security';
import { iso2FromName, getCountry, mainCountries } from '../src/lib/countries';
import { scoreDestination, lin, logScale, type ScoringData } from '../src/lib/scoring';
import { estimateBudget } from '../src/lib/budget';
import { bestMonths, rangeLabel } from '../src/lib/climate';
import { encodeRequirement, decodeRequirement, passportAccessScore } from '../src/lib/visa';
import { parseAmount } from '../src/lib/format';
import { pointInFeature, haversine } from '../src/lib/geo';

const ukMentions = parseUkRegional(uk.body);
const usMentions = parseUsRegional(us.Summary);
const ukRec: AdvisoryRecord = { source: 'uk', level: ukCountryLevel(uk.alert_status), label: '', baselineLevel: 1, updated: null, url: '', regional: ukMentions, hasRegional: true };
const usRec: AdvisoryRecord = { source: 'us', level: usLevelFromTitle(us.Title), label: '', baselineLevel: usLevelFromTitle(us.Title), updated: null, url: '', regional: usMentions, hasRegional: true };

describe('official advisory parsing (Nigeria fixtures from GOV.UK and US State Dept)', () => {
  it('reads country levels', () => {
    expect(ukCountryLevel(uk.alert_status)).toBe(2); // advice against travel to parts
    expect(usLevelFromTitle(us.Title)).toBe(3);
    expect(caLevel(0)).toBe(1);
    expect(caLevel(3)).toBe(4);
  });

  it('extracts UK lists with levels', () => {
    expect(ukMentions.find((m) => m.text === 'Borno State')?.level).toBe(4);
    expect(ukMentions.find((m) => m.text === 'Bauchi State')?.level).toBe(3);
    expect(ukMentions.every((m) => m.level === 3 || m.level === 4)).toBe(true);
  });

  it('extracts US "Do Not Travel" lines with threats', () => {
    expect(usMentions.length).toBeGreaterThanOrEqual(3);
    expect(usMentions.every((m) => m.level === 4)).toBe(true);
    expect(usMentions[0].threats).toEqual(expect.arrayContaining(['Terrorism', 'Kidnapping']));
  });
});

describe('regional security assessment', () => {
  const advs = [ukRec, usRec];
  it('classifies Borno as critical, named by both publishers', () => {
    const r = assessRegion('Borno', advs);
    expect(r.cls).toBe('red');
    expect(r.verdicts.every((v) => v.basis === 'named')).toBe(true);
    expect(r.score).toBeLessThan(15);
  });

  it('applies the US country-wide level to Lagos (not named), never "safe" by omission', () => {
    const r = assessRegion('Lagos', advs);
    expect(r.cls).toBe('orange'); // US level 3 applies country-wide
    expect(r.verdicts.find((v) => v.source === 'us')?.basis).toBe('country-wide');
  });

  it('flags partial-area advice (northern Adamawa, riverine areas, Port Harcourt exception)', () => {
    expect(assessRegion('Adamawa', [usRec]).partial).toBe(true);
    expect(assessRegion('Cross River', [ukRec]).partial).toBe(true);
    const rivers = assessRegion('Rivers', [usRec]);
    expect(rivers.partial).toBe(true);
  });

  it('does not confuse Niger State with the Niger Delta', () => {
    const r = assessRegion('Niger', [{ ...usRec, regional: [{ level: 4, text: 'Unrest in the Niger Delta region due to crime', threats: [] }] }]);
    expect(r.verdicts[0].basis).toBe('country-wide');
  });

  it('every one of the 37 Nigerian units gets a classification, none grey', () => {
    expect(ngaRegions).toHaveLength(37);
    for (const n of ngaRegions) expect(assessRegion(n, advs).cls).not.toBe('grey');
  });

  it('returns grey (insufficient data) without advisories', () => {
    expect(assessRegion('Lagos', []).cls).toBe('grey');
    expect(assessCountry([]).cls).toBe('grey');
  });
});

describe('country name resolution for advisory publishers', () => {
  it.each([
    ['Burma', 'MM'],
    ['Côte d’Ivoire', 'CI'],
    ['The Kyrgyz Republic', 'KG'],
    ['The Gambia', 'GM'],
    ['Democratic Republic of the Congo', 'CD'],
    ['Republic of Congo', 'CG'],
    ['Mexico Travel Advisory', 'MX'],
    ['Switzerland ', 'CH'],
    ['Nigeria', 'NG'],
    ['South Korea', 'KR'],
    ['Turkey', 'TR'],
  ])('%s → %s', (name, iso) => expect(iso2FromName(name)).toBe(iso));

  it('has a usable directory of countries', () => {
    expect(mainCountries.length).toBeGreaterThan(190);
    expect(getCountry('NG')?.capital).toBe('Abuja');
    expect(getCountry('nga')?.iso2).toBe('NG');
  });
});

describe('scoring engine', () => {
  const data: ScoringData = {
    indicators: {
      fetchedAt: '2026-12-01',
      values: {
        NGA: { 'VC.IHR.PSRC.P5': [15.7, 2023], 'SP.DYN.LE00.IN': [54.6, 2024], 'GOV_WGI_PV.SC': [8, 2025] },
        USA: { 'PA.NUS.PRVT.PP': [1, 2025], 'PA.NUS.FCRF': [1, 2025] },
      },
    },
    advisories: { fetchedAt: '2026-12-01', countries: { NG: { uk: { ...ukRec, slug: 'nigeria' }, us: usRec } } },
    hazards: [],
    visa: null,
    landmarkCounts: null,
  };

  it('normalises with stated bounds', () => {
    expect(lin(55, 55, 84)).toBe(0);
    expect(lin(84, 55, 84)).toBe(100);
    expect(lin(1.3, 1.3, 0.25)).toBe(0);
    expect(logScale(8e7, 5e4, 8e7)).toBe(100);
  });

  it('never fills missing inputs and reports lower confidence', () => {
    const s = scoreDestination('NG', 'GB', data);
    const health = s.categories.find((c) => c.id === 'healthcare')!;
    expect(health.inputs.map((i) => i.key)).toEqual(['life']);
    expect(health.missing).toEqual(['physicians', 'sanitation']);
    expect(health.confidence).toBeCloseTo(1 / 3);
    expect(s.categories.find((c) => c.id === 'visa')!.score).toBeNull();
  });

  it('withholds an overall score when data is insufficient', () => {
    const s = scoreDestination('NG', 'GB', data);
    expect(s.confidence).toBeLessThan(0.45);
    expect(s.overall).toBeNull();
    expect(s.confidenceLabel).toBe('Insufficient');
  });

  it('caps destinations with "avoid all travel" advice at 30', () => {
    const full: ScoringData = {
      ...data,
      advisories: { fetchedAt: '', countries: { XX: {} as any, JP: { us: { ...usRec, level: 4, baselineLevel: 4, regional: [] } } } },
      indicators: {
        fetchedAt: '',
        values: {
          JPN: { 'VC.IHR.PSRC.P5': [0.2, 2023], 'SP.DYN.LE00.IN': [84, 2024], 'SH.MED.PHYS.ZS': [2.6, 2022], 'SH.STA.SMSS.ZS': [99, 2024], 'EG.ELC.ACCS.ZS': [100, 2024], 'IT.NET.USER.ZS': [85, 2024], 'SH.H2O.SMDW.ZS': [99, 2024], 'LP.LPI.INFR.XQ': [4.2, 2022], 'IS.AIR.PSGR': [1.2e8, 2023], 'SP.POP.TOTL': [1.23e8, 2025], 'GOV_WGI_PV.SC': [90, 2025], 'GOV_WGI_RL.SC': [90, 2025], 'EN.ATM.PM25.MC.M3': [11, 2023], 'PA.NUS.PRVT.PP': [103, 2025], 'PA.NUS.FCRF': [150, 2025], 'FP.CPI.TOTL.ZG': [3, 2025], 'ST.INT.ARVL': [3e7, 2023] },
          USA: { 'PA.NUS.PRVT.PP': [1, 2025], 'PA.NUS.FCRF': [1, 2025] },
        },
      },
    };
    const s = scoreDestination('JP', 'GB', full);
    expect(s.overall).not.toBeNull();
    expect(s.overall!).toBeLessThanOrEqual(30);
  });
});

describe('budget estimator', () => {
  it('scales with price level and travellers', () => {
    const base = { travellers: 2, days: 7, style: 'midrange' as const, accommodation: 'hotel' as const, budget: 5000, usdToUser: 1 };
    const cheap = estimateBudget({ ...base, priceLevel: 0.3 });
    const dear = estimateBudget({ ...base, priceLevel: 1.2 });
    expect(cheap.total).toBeLessThan(dear.total);
    expect(cheap.remaining).toBeCloseTo(5000 - cheap.total);
    expect(cheap.dailyAllowance).toBeCloseTo(5000 / 7);
    expect(cheap.lines.reduce((s, l) => s + l.total, 0)).toBeCloseTo(cheap.total);
  });
});

describe('climate rules', () => {
  it('groups best months across the year boundary', () => {
    expect(rangeLabel([10, 11, 0, 1])).toBe('Nov–Feb');
    expect(rangeLabel([3, 4, 8])).toBe('Apr–May, Sep');
    expect(rangeLabel([])).toBe('No clearly favourable season');
    expect(rangeLabel([0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11])).toBe('Year-round except Apr');
  });
  it('prefers mild, dry months', () => {
    const months = Array.from({ length: 12 }, (_, i) => ({ tmax: i === 5 ? 26 : 38, tmin: i === 5 ? 18 : 28, precip: i === 5 ? 20 : 250 }));
    expect(bestMonths(months).indices).toEqual([5]);
  });
});

describe('visa tokens', () => {
  it('round-trips dataset values', () => {
    expect(decodeRequirement(encodeRequirement('30'))).toEqual({ type: 'visa-free', days: 30 });
    expect(decodeRequirement(encodeRequirement('visa on arrival'))?.type).toBe('visa-on-arrival');
    expect(decodeRequirement(encodeRequirement('e-visa'))?.type).toBe('e-visa');
    expect(decodeRequirement(encodeRequirement('eta'))?.type).toBe('eta');
    expect(decodeRequirement(encodeRequirement('visa required'))?.type).toBe('embassy');
    expect(decodeRequirement(encodeRequirement('no admission'))?.type).toBe('no-admission');
    expect(decodeRequirement(encodeRequirement('-1'))?.type).toBe('own');
  });
  it('computes an accessibility score ignoring the own country', () => {
    expect(passportAccessScore(['self', 'vf', 'vr'])).toBe(Math.round((100 + 25) / 2));
  });
});

describe('helpers', () => {
  it.each([
    ['$10,000', 10000],
    ['10000', 10000],
    ['₦2.5m', 2_500_000],
    ['1,234.50', 1234.5],
    ['12,5', 12.5],
    ['abc', null],
  ])('parseAmount(%s) = %s', (s, v) => expect(parseAmount(s)).toBe(v));

  it('point in polygon and distance', () => {
    const sq: GeoJSON.Feature = { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]] } };
    expect(pointInFeature(5, 5, sq)).toBe(true);
    expect(pointInFeature(15, 5, sq)).toBe(false);
    expect(Math.round(haversine(51.5074, -0.1278, 48.8566, 2.3522))).toBeGreaterThan(330);
  });
});
