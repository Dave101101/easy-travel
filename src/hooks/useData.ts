import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { loadData, type DataKey, type DataFiles } from '../lib/data';
import { landmarkCounts, scoreDestination, type DestinationScore, type ScoringData } from '../lib/scoring';
import { useStore } from '../lib/storage';
import { mainCountries } from '../lib/countries';

export function useDataset<K extends DataKey>(key: K, enabled = true) {
  return useQuery<DataFiles[K]>({
    queryKey: ['data', key],
    queryFn: () => loadData(key),
    enabled,
    staleTime: 10 * 60_000,
    retry: 1,
  });
}

/** Everything the scoring engine needs, loaded in parallel */
export function useScoringData(): { data: ScoringData; loading: boolean; errors: string[] } {
  const indicators = useDataset('indicators');
  const advisories = useDataset('advisories');
  const hazards = useDataset('hazards');
  const visa = useDataset('visa');
  const landmarks = useDataset('landmarks-top');
  const data = useMemo<ScoringData>(
    () => ({
      indicators: indicators.data ?? null,
      advisories: advisories.data ?? null,
      hazards: hazards.data?.events ?? null,
      visa: visa.data ?? null,
      landmarkCounts: landmarks.data ? (landmarks.data.counts ? new Map(Object.entries(landmarks.data.counts)) : landmarkCounts(landmarks.data.landmarks)) : null,
    }),
    [indicators.data, advisories.data, hazards.data, visa.data, landmarks.data],
  );
  const qs = { indicators, advisories, hazards, visa, landmarks };
  return {
    data,
    loading: Object.values(qs).some((q) => q.isLoading),
    errors: Object.entries(qs)
      .filter(([, q]) => q.isError)
      .map(([k, q]) => `${k}: ${(q.error as Error)?.message}`),
  };
}

/** Scores for every country for the current passport, memoised */
export function useAllScores(passportOverride?: string) {
  const { prefs } = useStore();
  const passport = passportOverride ?? prefs.passport;
  const { data, loading, errors } = useScoringData();
  const scores = useMemo(() => {
    const m = new Map<string, DestinationScore>();
    if (loading) return m;
    for (const c of mainCountries) m.set(c.iso2, scoreDestination(c.iso2, passport, data));
    return m;
  }, [data, passport, loading]);
  return { scores, loading, errors, data, passport };
}
