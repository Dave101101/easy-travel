import { useQuery } from '@tanstack/react-query';
import { liveWikiFirst } from '../lib/live';
import { Skeleton, SourceLine } from './ui';

/** Shows the first available Wikipedia summary from a list of candidate article titles. */
export function WikiBlock({ titles, fallback, className }: { titles: string[]; fallback?: string; className?: string }) {
  const q = useQuery({
    queryKey: ['wiki-first', titles],
    queryFn: async () => {
      const r = await liveWikiFirst(titles);
      return r.data ? r : null;
    },
    staleTime: 3600_000,
  });
  if (q.isLoading)
    return (
      <div className={className}>
        <Skeleton className="mb-2 h-4 w-full" />
        <Skeleton className="mb-2 h-4 w-11/12" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    );
  if (q.isError || !q.data)
    return <p className={`text-sm text-muted ${className ?? ''}`}>{fallback ?? (q.isError ? 'This description could not be loaded right now.' : 'No encyclopaedia summary is available for this topic.')}</p>;
  return (
    <div className={className}>
      <p className="leading-relaxed text-earth-soft">{q.data.data!.extract}</p>
      <SourceLine className="mt-2" source={`Wikipedia: “${q.data.data!.title}” (CC BY-SA 4.0)`} href={q.data.data!.url} stale={q.data.stale} />
    </div>
  );
}
