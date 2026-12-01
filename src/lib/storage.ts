// Favourites and preferences stored in this browser only (no account needed).
import { useSyncExternalStore } from 'react';

export type TravelStyle = 'budget' | 'midrange' | 'luxury';
export type Interest = 'beaches' | 'culture' | 'nature' | 'adventure' | 'food' | 'city' | 'history' | 'relaxation';

export interface Prefs {
  passport: string; // ISO2
  currency: string; // ISO 4217
  style: TravelStyle;
  interests: Interest[];
}

export interface Store {
  favouriteCountries: string[];
  favouriteLandmarks: string[];
  savedDestinations: { iso2: string; note?: string; savedAt: string }[];
  recent: string[];
  prefs: Prefs;
}

const KEY = 'et:store:v1';
const DEFAULT: Store = {
  favouriteCountries: [],
  favouriteLandmarks: [],
  savedDestinations: [],
  recent: [],
  prefs: { passport: 'NG', currency: 'NGN', style: 'midrange', interests: [] },
};

function load(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT, ...parsed, prefs: { ...DEFAULT.prefs, ...parsed.prefs } };
  } catch {
    return DEFAULT;
  }
}

let state: Store = typeof window === 'undefined' ? DEFAULT : load();
const listeners = new Set<() => void>();

function set(next: Store) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: keep in memory for this visit */
  }
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      state = load();
      listeners.forEach((l) => l());
    }
  });
}

export function useStore(): Store {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => DEFAULT,
  );
}

export const store = {
  get: () => state,
  toggleCountry(iso2: string) {
    const has = state.favouriteCountries.includes(iso2);
    set({ ...state, favouriteCountries: has ? state.favouriteCountries.filter((c) => c !== iso2) : [iso2, ...state.favouriteCountries] });
  },
  toggleLandmark(id: string) {
    const has = state.favouriteLandmarks.includes(id);
    set({ ...state, favouriteLandmarks: has ? state.favouriteLandmarks.filter((c) => c !== id) : [id, ...state.favouriteLandmarks] });
  },
  toggleSaved(iso2: string) {
    const has = state.savedDestinations.some((d) => d.iso2 === iso2);
    set({
      ...state,
      savedDestinations: has ? state.savedDestinations.filter((d) => d.iso2 !== iso2) : [{ iso2, savedAt: new Date().toISOString() }, ...state.savedDestinations],
    });
  },
  setNote(iso2: string, note: string) {
    set({ ...state, savedDestinations: state.savedDestinations.map((d) => (d.iso2 === iso2 ? { ...d, note } : d)) });
  },
  visit(iso2: string) {
    if (state.recent[0] === iso2) return;
    set({ ...state, recent: [iso2, ...state.recent.filter((c) => c !== iso2)].slice(0, 12) });
  },
  clearRecent() {
    set({ ...state, recent: [] });
  },
  setPrefs(p: Partial<Prefs>) {
    set({ ...state, prefs: { ...state.prefs, ...p } });
  },
  reset() {
    set(DEFAULT);
  },
};
