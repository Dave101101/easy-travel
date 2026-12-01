import { useQuery } from '@tanstack/react-query';
import { liveRates } from '../lib/live';
import { useDataset } from './useData';

export interface RatesState {
  rates: Record<string, number> | null; // 1 USD = x CUR
  date: string | null; // reference date of the rates
  fetchedAt: string | null;
  names: Record<string, string>;
  origin: 'live' | 'cache' | 'snapshot' | null;
  loading: boolean;
  error: string | null;
  convert: (amount: number, from: string, to: string) => number | null;
  refetch: () => void;
}

/** Live Frankfurter rates, falling back to the cached copy, then to the build snapshot */
export function useRates(): RatesState {
  const live = useQuery({ queryKey: ['fx'], queryFn: liveRates, staleTime: 3 * 3600_000, retry: 1 });
  const snap = useDataset('rates');
  let rates: Record<string, number> | null = null;
  let date: string | null = null;
  let fetchedAt: string | null = null;
  let origin: RatesState['origin'] = null;
  if (live.data) {
    rates = live.data.data.rates;
    date = live.data.data.date;
    fetchedAt = live.data.fetchedAt;
    origin = live.data.stale ? 'cache' : 'live';
  } else if (snap.data && (live.isError || !live.isLoading)) {
    rates = Object.fromEntries(Object.entries(snap.data.rates).map(([k, v]) => [k, v.rate]));
    date = Object.values(snap.data.rates).reduce((m, v) => (v.date > m ? v.date : m), '');
    fetchedAt = snap.data.fetchedAt;
    origin = 'snapshot';
  }
  const names = snap.data?.names ?? {};
  // Only keep real currencies (Frankfurter v2 also lists some crypto assets)
  if (rates && Object.keys(names).length) rates = Object.fromEntries(Object.entries(rates).filter(([k]) => names[k] || k === 'USD'));
  const convert = (amount: number, from: string, to: string) => {
    if (!rates || !rates[from] || !rates[to]) return null;
    return (amount / rates[from]) * rates[to];
  };
  return {
    rates,
    date,
    fetchedAt,
    names,
    origin,
    loading: live.isLoading && !snap.data,
    error: live.isError ? (live.error as Error).message : null,
    convert,
    refetch: () => live.refetch(),
  };
}
