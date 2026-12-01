// World Bank indicators used across the app. All are CC BY 4.0 (World Bank Open Data),
// except the Worldwide Governance Indicators (source 3), also published by the World Bank under CC BY 4.0.

export interface IndicatorDef {
  code: string;
  label: string;
  short: string;
  unit: string;
  source?: number; // World Bank source id (default: WDI)
  decimals: number;
}

export const INDICATORS: IndicatorDef[] = [
  { code: 'SP.POP.TOTL', label: 'Population, total', short: 'Population', unit: 'people', decimals: 0 },
  { code: 'NY.GDP.PCAP.CD', label: 'GDP per capita (current US$)', short: 'GDP per capita', unit: 'US$', decimals: 0 },
  { code: 'PA.NUS.PRVT.PP', label: 'PPP conversion factor, private consumption (LCU per international $)', short: 'PPP factor (consumption)', unit: 'LCU per intl $', decimals: 2 },
  { code: 'PA.NUS.FCRF', label: 'Official exchange rate (LCU per US$, period average)', short: 'Official exchange rate', unit: 'LCU per US$', decimals: 2 },
  { code: 'FP.CPI.TOTL.ZG', label: 'Inflation, consumer prices (annual %)', short: 'Inflation', unit: '%', decimals: 1 },
  { code: 'ST.INT.ARVL', label: 'International tourism, number of arrivals', short: 'International arrivals', unit: 'arrivals', decimals: 0 },
  { code: 'ST.INT.RCPT.CD', label: 'International tourism, receipts (current US$)', short: 'Tourism receipts', unit: 'US$', decimals: 0 },
  { code: 'VC.IHR.PSRC.P5', label: 'Intentional homicides (per 100,000 people)', short: 'Homicide rate', unit: 'per 100k', decimals: 1 },
  { code: 'SP.DYN.LE00.IN', label: 'Life expectancy at birth, total (years)', short: 'Life expectancy', unit: 'years', decimals: 1 },
  { code: 'SH.MED.PHYS.ZS', label: 'Physicians (per 1,000 people)', short: 'Physicians', unit: 'per 1,000', decimals: 2 },
  { code: 'SH.STA.SMSS.ZS', label: 'People using safely managed sanitation services (% of population)', short: 'Safe sanitation', unit: '%', decimals: 0 },
  { code: 'SH.H2O.SMDW.ZS', label: 'People using safely managed drinking water services (% of population)', short: 'Safe drinking water', unit: '%', decimals: 0 },
  { code: 'IT.NET.USER.ZS', label: 'Individuals using the Internet (% of population)', short: 'Internet users', unit: '%', decimals: 0 },
  { code: 'EG.ELC.ACCS.ZS', label: 'Access to electricity (% of population)', short: 'Electricity access', unit: '%', decimals: 0 },
  { code: 'IS.AIR.PSGR', label: 'Air transport, passengers carried', short: 'Air passengers', unit: 'passengers', decimals: 0 },
  { code: 'LP.LPI.INFR.XQ', label: 'Logistics performance index: quality of trade and transport infrastructure (1=low to 5=high)', short: 'Transport infrastructure (LPI)', unit: '1–5', decimals: 1 },
  { code: 'EN.ATM.PM25.MC.M3', label: 'PM2.5 air pollution, mean annual exposure (µg/m³)', short: 'PM2.5 air pollution', unit: 'µg/m³', decimals: 1 },
  { code: 'GOV_WGI_PV.SC', label: 'Political Stability and Absence of Violence/Terrorism – governance score (0–100)', short: 'Political stability (WGI)', unit: '0–100', source: 3, decimals: 0 },
  { code: 'GOV_WGI_RL.SC', label: 'Rule of Law – governance score (0–100)', short: 'Rule of law (WGI)', unit: '0–100', source: 3, decimals: 0 },
];

export const INDICATOR_BY_CODE = new Map(INDICATORS.map((i) => [i.code, i]));

/** [value, year] per indicator code, per ISO3 country */
export type IndicatorValues = Record<string, Record<string, [number, number]>>;
