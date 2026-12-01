import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Settings2 } from 'lucide-react';
import { PageHeader, Container, Section, Empty, MoreLink } from '../components/ui';
import { CountryCard, LandmarkCard } from '../components/cards';
import { CountryPicker } from '../components/CountryPicker';
import { useAllScores, useDataset } from '../hooks/useData';
import { useRates } from '../hooks/useRates';
import { useStore, store, type Interest, type TravelStyle } from '../lib/storage';
import { countryCovers } from '../lib/guides';
import { getCountry } from '../lib/countries';
import { fmtDate } from '../lib/format';

const INTERESTS: Interest[] = ['beaches', 'culture', 'history', 'nature', 'adventure', 'city', 'relaxation', 'food'];

export default function Saved() {
  const s = useStore();
  const { scores } = useAllScores();
  const lm = useDataset('landmarks');
  const fx = useRates();
  const covers = useMemo(() => countryCovers(lm.data?.landmarks ?? []), [lm.data]);
  const favLandmarks = (lm.data?.landmarks ?? []).filter((l) => s.favouriteLandmarks.includes(l.id));

  return (
    <>
      <PageHeader eyebrow="No account needed" title="Saved & preferences" intro="Your favourites, trip list and preferences are stored only in this browser (LocalStorage). Nothing is uploaded, and clearing your browser data removes them." />
      <Container>
        <Section title="Saved destinations (trip list)">
          {s.savedDestinations.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {s.savedDestinations.map((d) => {
                const c = getCountry(d.iso2);
                if (!c) return null;
                return (
                  <div key={d.iso2} className="card p-4">
                    <div className="flex items-center justify-between">
                      <Link to={`/country/${c.slug}`} className="text-lg font-semibold hover:text-burnt">
                        {c.flag} {c.name}
                      </Link>
                      <button className="chip" aria-label={`Remove ${c.name}`} onClick={() => store.toggleSaved(d.iso2)}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-muted">Saved {fmtDate(d.savedAt)}</p>
                    <textarea className="input mt-3 h-20 text-sm" placeholder="Notes: dates, ideas, things to check…" defaultValue={d.note} onBlur={(e) => store.setNote(d.iso2, e.target.value)} aria-label={`Notes for ${c.name}`} />
                    <div className="mt-2 flex gap-3 text-sm">
                      <Link to={`/should-i-travel?dest=${c.iso2}`} className="font-semibold text-burnt hover:underline">Assess</Link>
                      <Link to={`/budget?dest=${c.iso2}`} className="font-semibold text-burnt hover:underline">Budget</Link>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <Empty title="Your trip list is empty" message="Use “Save destination” on any country profile.">
              <MoreLink to="/countries">Explore countries</MoreLink>
            </Empty>
          )}
        </Section>

        <Section title="Favourite countries">
          {s.favouriteCountries.length ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {s.favouriteCountries.map((iso, i) => (
                <CountryCard key={iso} iso2={iso} image={covers.get(iso)} score={scores.get(iso)} index={i} />
              ))}
            </div>
          ) : (
            <Empty title="No favourite countries yet" message="Tap the heart on any country card." />
          )}
        </Section>

        <Section title="Favourite landmarks">
          {favLandmarks.length ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {favLandmarks.map((l, i) => (
                <LandmarkCard key={l.id} l={l} index={i} compact />
              ))}
            </div>
          ) : (
            <Empty title="No favourite landmarks yet" message="Tap the heart on any landmark." />
          )}
        </Section>

        <Section
          title={
            <span className="flex items-center gap-2">
              <Settings2 className="h-6 w-6 text-burnt" /> Preferences
            </span>
          }
        >
          <div className="card grid gap-5 p-6 md:grid-cols-2">
            <CountryPicker label="Preferred passport nationality" value={s.prefs.passport} onChange={(v) => v && store.setPrefs({ passport: v })} />
            <div>
              <label className="label" htmlFor="pc">Preferred currency</label>
              <select id="pc" className="input" value={s.prefs.currency} onChange={(e) => store.setPrefs({ currency: e.target.value })}>
                {Object.keys(fx.rates ?? { [s.prefs.currency]: 1 }).sort().map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="ps">Travel style</label>
              <select id="ps" className="input" value={s.prefs.style} onChange={(e) => store.setPrefs({ style: e.target.value as TravelStyle })}>
                <option value="budget">Budget</option>
                <option value="midrange">Mid-range</option>
                <option value="luxury">Luxury</option>
              </select>
            </div>
            <div>
              <span className="label">Interests</span>
              <div className="flex flex-wrap gap-2">
                {INTERESTS.map((i) => (
                  <button key={i} className={s.prefs.interests.includes(i) ? 'chip-active' : 'chip'} onClick={() => store.setPrefs({ interests: s.prefs.interests.includes(i) ? s.prefs.interests.filter((x) => x !== i) : [...s.prefs.interests, i] })}>
                    {i[0].toUpperCase() + i.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <button
            className="mt-4 text-sm font-semibold text-terracotta hover:underline"
            onClick={() => {
              if (confirm('Remove all favourites, saved destinations, history and preferences from this browser?')) store.reset();
            }}
          >
            Clear all saved data
          </button>
        </Section>
      </Container>
    </>
  );
}
