// Small persistent cache on top of localStorage.
// Every read/write is guarded: storage can be unavailable (private mode, quota, blocked).

const PREFIX = 'et:cache:';

export interface Cached<T> {
  data: T;
  fetchedAt: string;
}

export function readCache<T>(key: string): Cached<T> | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as Cached<T>) : null;
  } catch {
    return null;
  }
}

export function writeCache<T>(key: string, data: T): Cached<T> {
  const entry = { data, fetchedAt: new Date().toISOString() };
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    // Quota exceeded: drop the oldest cache entries and try once more
    try {
      const keys = Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));
      keys.slice(0, Math.ceil(keys.length / 2)).forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(PREFIX + key, JSON.stringify(entry));
    } catch {
      /* give up silently; the app works without the cache */
    }
  }
  return entry;
}

export interface LiveResult<T> {
  data: T;
  fetchedAt: string;
  /** true when the live request failed and cached data is being shown */
  stale: boolean;
  error?: string;
}

/**
 * Fetch live data with a cache-first policy:
 *  - fresh cache (younger than ttl) → returned without a request
 *  - otherwise request live; on success cache it
 *  - on failure return the last cached copy marked stale, or throw if nothing cached
 */
export async function cachedLive<T>(key: string, ttlMs: number, fetcher: () => Promise<T>): Promise<LiveResult<T>> {
  const hit = readCache<T>(key);
  if (hit && Date.now() - Date.parse(hit.fetchedAt) < ttlMs) return { ...hit, stale: false };
  try {
    const data = await fetcher();
    const entry = writeCache(key, data);
    return { ...entry, stale: false };
  } catch (e: any) {
    if (hit) return { ...hit, stale: true, error: String(e?.message ?? e) };
    throw e;
  }
}

export async function fetchJson<T = any>(url: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(init?.timeoutMs ?? 20_000) });
  if (!res.ok) throw new Error(`${new URL(url).hostname} responded ${res.status}`);
  return res.json();
}
