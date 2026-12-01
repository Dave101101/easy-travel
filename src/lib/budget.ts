/*
 * Travel budget ESTIMATOR.
 *
 * These are model estimates, not market prices. Method:
 *   reference daily cost (stated assumption, at United States price levels)
 *   × destination price-level adjustment (World Bank PPP ÷ exchange rate, relative to the US,
 *     raised to the power 0.7 because visitor-facing prices vary less than local consumption prices)
 *   × number of travellers / rooms × days
 * Users should check live prices before booking.
 */
export type Style = 'budget' | 'midrange' | 'luxury';
export type Accommodation = 'hostel' | 'guesthouse' | 'hotel' | 'apartment' | 'resort';

/** Reference daily costs in USD at US price levels (model assumptions, editable in one place) */
export const REFERENCE_DAILY_USD: Record<Style, { food: number; transport: number; attractions: number; shopping: number; misc: number }> = {
  budget: { food: 35, transport: 12, attractions: 12, shopping: 8, misc: 8 },
  midrange: { food: 70, transport: 28, attractions: 30, shopping: 25, misc: 18 },
  luxury: { food: 160, transport: 75, attractions: 80, shopping: 90, misc: 45 },
};

/** Reference nightly cost per room in USD at US price levels; rooms hold 2 people (hostel: per bed) */
export const REFERENCE_NIGHTLY_USD: Record<Accommodation, { perBed: boolean; usd: Record<Style, number> }> = {
  hostel: { perBed: true, usd: { budget: 40, midrange: 60, luxury: 90 } },
  guesthouse: { perBed: false, usd: { budget: 80, midrange: 120, luxury: 170 } },
  hotel: { perBed: false, usd: { budget: 120, midrange: 190, luxury: 420 } },
  apartment: { perBed: false, usd: { budget: 100, midrange: 160, luxury: 320 } },
  resort: { perBed: false, usd: { budget: 220, midrange: 330, luxury: 650 } },
};

export const ELASTICITY = 0.7;

export interface BudgetInput {
  priceLevel: number; // relative to US = 1
  travellers: number;
  days: number;
  style: Style;
  accommodation: Accommodation;
  budget: number; // in user currency
  usdToUser: number; // 1 USD = x user currency
}

export interface BudgetLine {
  id: 'accommodation' | 'food' | 'transport' | 'attractions' | 'shopping' | 'misc';
  label: string;
  total: number; // user currency
}

export interface BudgetResult {
  lines: BudgetLine[];
  total: number;
  perDay: number;
  perPersonPerDay: number;
  remaining: number;
  dailyAllowance: number; // budget per day available
  multiplier: number;
}

export function estimateBudget(i: BudgetInput): BudgetResult {
  const multiplier = Math.pow(Math.max(0.1, i.priceLevel), ELASTICITY);
  const ref = REFERENCE_DAILY_USD[i.style];
  const acc = REFERENCE_NIGHTLY_USD[i.accommodation];
  const nights = Math.max(0, i.days - 1) || 1;
  const units = acc.perBed ? i.travellers : Math.ceil(i.travellers / 2);
  const conv = (usd: number) => usd * multiplier * i.usdToUser;
  const lines: BudgetLine[] = [
    { id: 'accommodation', label: 'Accommodation', total: conv(acc.usd[i.style] * units * nights) },
    { id: 'food', label: 'Food & drink', total: conv(ref.food * i.travellers * i.days) },
    { id: 'transport', label: 'Local transportation', total: conv(ref.transport * i.travellers * i.days) },
    { id: 'attractions', label: 'Attractions & activities', total: conv(ref.attractions * i.travellers * i.days) },
    { id: 'shopping', label: 'Shopping & souvenirs', total: conv(ref.shopping * i.travellers * i.days) },
    { id: 'misc', label: 'Miscellaneous (SIM, tips, fees)', total: conv(ref.misc * i.travellers * i.days) },
  ];
  const total = lines.reduce((s, l) => s + l.total, 0);
  return {
    lines,
    total,
    perDay: total / i.days,
    perPersonPerDay: total / i.days / i.travellers,
    remaining: i.budget - total,
    dailyAllowance: i.budget / i.days,
    multiplier,
  };
}
