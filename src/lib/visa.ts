// Visa requirement model built on the open Passport Index dataset
// (github.com/ilyankou/passport-index-dataset, MIT licence).

export type VisaType = 'visa-free' | 'visa-on-arrival' | 'e-visa' | 'eta' | 'embassy' | 'no-admission' | 'own';

export interface VisaInfo {
  type: VisaType;
  days: number | null;
}

/** Compact token stored in visa.json */
export function encodeRequirement(raw: string): string {
  const v = raw.trim().toLowerCase();
  if (v === '-1') return 'self';
  if (/^\d+$/.test(v)) return `vf:${v}`;
  if (v === 'visa free') return 'vf';
  if (v === 'visa on arrival') return 'voa';
  if (v === 'e-visa') return 'ev';
  if (v === 'eta') return 'eta';
  if (v === 'visa required') return 'vr';
  if (v === 'no admission' || v === 'covid ban') return 'na';
  return 'unknown';
}

export function decodeRequirement(token: string | undefined): VisaInfo | null {
  if (!token || token === 'unknown') return null;
  if (token === 'self') return { type: 'own', days: null };
  if (token.startsWith('vf')) return { type: 'visa-free', days: token.includes(':') ? Number(token.split(':')[1]) : null };
  if (token === 'voa') return { type: 'visa-on-arrival', days: null };
  if (token === 'ev') return { type: 'e-visa', days: null };
  if (token === 'eta') return { type: 'eta', days: null };
  if (token === 'vr') return { type: 'embassy', days: null };
  if (token === 'na') return { type: 'no-admission', days: null };
  return null;
}

export const VISA_META: Record<VisaType, { label: string; group: string; color: string; access: number; process: string }> = {
  own: { label: 'Your own country', group: 'Own country', color: '#4A3025', access: 100, process: 'No visa needed: this is your country of nationality.' },
  'visa-free': {
    label: 'Visa-free',
    group: 'Visa-free',
    color: '#2F855A',
    access: 100,
    process: 'No visa application. Present a valid passport at the border; officers may ask for proof of onward travel, accommodation and funds.',
  },
  'visa-on-arrival': {
    label: 'Visa on arrival',
    group: 'Visa on arrival',
    color: '#7BA23F',
    access: 85,
    process: 'Apply at the port of entry. Expect to complete a form, pay a fee and show a return ticket, accommodation details and sometimes photos.',
  },
  eta: {
    label: 'Electronic travel authorisation',
    group: 'Conditional entry',
    color: '#C9A227',
    access: 75,
    process: 'Visa-exempt, but you must obtain an electronic travel authorisation online before departure. Entry remains conditional on approval.',
  },
  'e-visa': {
    label: 'e-Visa',
    group: 'e-Visa',
    color: '#F2B66D',
    access: 65,
    process: 'Apply online through the official government portal before travelling, upload documents, pay the fee and carry the approval.',
  },
  embassy: {
    label: 'Embassy visa required',
    group: 'Embassy visa',
    color: '#D97745',
    access: 25,
    process: 'Apply in advance at an embassy, consulate or authorised visa centre. Typically requires an appointment, supporting documents, biometrics and a fee.',
  },
  'no-admission': {
    label: 'Entry not currently permitted',
    group: 'Conditional entry',
    color: '#8B1E1E',
    access: 0,
    process: 'The dataset records that holders of this passport are not currently admitted. Check official sources for exceptions.',
  },
};

/** The open dataset is community-maintained; flag it when the maintainer has not updated it recently */
export function visaDataAgeWarning(datasetUpdated: string | null | undefined): string | null {
  if (!datasetUpdated) return 'The date this visa data was last verified is unknown.';
  const months = (Date.now() - Date.parse(datasetUpdated)) / (30 * 86400_000);
  if (months > 6) return `This visa data was last updated by its maintainer about ${Math.round(months)} months ago. Rules may have changed since, so confirm with the official sources before you travel.`;
  return null;
}

export const VISA_GROUPS = ['Visa-free', 'Visa on arrival', 'e-Visa', 'Embassy visa', 'Conditional entry'] as const;

/** Share of world destinations reachable without an embassy visa, weighted by ease (0-100) */
export function passportAccessScore(tokens: string[]): number | null {
  const infos = tokens.map(decodeRequirement).filter((x): x is VisaInfo => !!x && x.type !== 'own');
  if (!infos.length) return null;
  const sum = infos.reduce((s, i) => s + VISA_META[i.type].access, 0);
  return Math.round(sum / infos.length);
}
