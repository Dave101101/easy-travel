import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Compass, Menu, X, Heart, ChevronDown, Coins, Calculator, Scale, HelpCircle, Globe2, ShieldAlert, Stamp, Landmark, Newspaper, BookOpen, Map, Info } from 'lucide-react';
import { Container } from './ui';
import { GlobalSearch } from './GlobalSearch';
import { useStore, store } from '../lib/storage';
import { getCountry } from '../lib/countries';
import { CountryPicker } from './CountryPicker';
import { cx } from '../lib/format';

const PRIMARY = [
  { to: '/countries', label: 'Countries', icon: Globe2 },
  { to: '/map', label: 'World map', icon: Map },
  { to: '/security', label: 'Security', icon: ShieldAlert },
  { to: '/visa', label: 'Visas', icon: Stamp },
  { to: '/landmarks', label: 'Landmarks', icon: Landmark },
  { to: '/news', label: 'News', icon: Newspaper },
  { to: '/guides', label: 'Guides', icon: BookOpen },
];
const TOOLS = [
  { to: '/should-i-travel', label: 'Should I travel there?', icon: HelpCircle, desc: 'A full assessment for your trip' },
  { to: '/compare', label: 'Compare countries', icon: Scale, desc: 'Up to three side by side' },
  { to: '/budget', label: 'Budget calculator', icon: Calculator, desc: 'Estimate your trip costs' },
  { to: '/currency', label: 'Currency converter', icon: Coins, desc: 'Central-bank reference rates' },
];

function PassportChip() {
  const { prefs } = useStore();
  const [open, setOpen] = useState(false);
  const c = getCountry(prefs.passport);
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="chip" aria-expanded={open} aria-label="Change passport nationality">
        <span className="text-base leading-none">{c?.flag}</span>
        <span className="hidden xl:inline">Passport</span>
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className="absolute right-0 z-[1200] mt-2 w-72 rounded-2xl border border-line bg-white p-4 shadow-[var(--shadow-lift)]">
          <p className="mb-2 text-sm text-earth-soft">Visa information and scores are personalised for this passport.</p>
          <CountryPicker
            label="Passport nationality"
            value={prefs.passport}
            onChange={(v) => {
              if (v) store.setPrefs({ passport: v });
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const [tools, setTools] = useState(false);
  const loc = useLocation();
  const { favouriteCountries, favouriteLandmarks, savedDestinations } = useStore();
  const savedCount = favouriteCountries.length + favouriteLandmarks.length + savedDestinations.length;

  useEffect(() => {
    setMenu(false);
    setTools(false);
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[2000] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-[1000] border-b border-line/80 bg-cream/90 backdrop-blur">
        <Container className="flex h-16 items-center gap-3">
          <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Easy Travel home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-burnt text-white">
              <Compass className="h-5 w-5" />
            </span>
            <span className="font-display text-xl font-semibold tracking-tight">
              Easy<span className="text-burnt">Travel</span>
            </span>
          </Link>
          <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Main">
            {PRIMARY.map((n) => (
              <NavLink key={n.to} to={n.to} className={({ isActive }) => cx('rounded-full px-3 py-2 text-sm font-medium transition-colors', isActive ? 'bg-sand text-burnt' : 'text-earth-soft hover:text-earth')}>
                {n.label}
              </NavLink>
            ))}
            <div className="relative">
              <button onClick={() => setTools((t) => !t)} aria-expanded={tools} className="flex items-center gap-1 rounded-full px-3 py-2 text-sm font-medium text-earth-soft hover:text-earth">
                Tools <ChevronDown className="h-3.5 w-3.5" />
              </button>
              <AnimatePresence>
                {tools && (
                  <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="absolute left-0 z-[1200] mt-2 w-80 rounded-2xl border border-line bg-white p-2 shadow-[var(--shadow-lift)]">
                    {TOOLS.map((t) => (
                      <Link key={t.to} to={t.to} className="flex items-start gap-3 rounded-xl p-3 hover:bg-sand">
                        <t.icon className="mt-0.5 h-5 w-5 text-burnt" />
                        <span>
                          <span className="block text-sm font-semibold">{t.label}</span>
                          <span className="block text-xs text-muted">{t.desc}</span>
                        </span>
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <GlobalSearch compact />
            <div className="hidden sm:block">
              <PassportChip />
            </div>
            <Link to="/saved" className="chip relative" aria-label={`Saved items (${savedCount})`}>
              <Heart className="h-4 w-4" />
              {savedCount > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-burnt px-1 text-[11px] font-bold text-white">{savedCount}</span>}
            </Link>
            <button className="chip lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu">
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </Container>
      </header>

      <AnimatePresence>
        {menu && (
          <motion.div className="fixed inset-0 z-[1500] bg-earth/40 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMenu(false)}>
            <motion.nav
              aria-label="Mobile"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-0 flex h-full w-[86%] max-w-sm flex-col overflow-y-auto bg-cream p-5"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display text-xl font-semibold">Menu</span>
                <button className="chip" onClick={() => setMenu(false)} aria-label="Close menu">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mb-4">
                <PassportChip />
              </div>
              {[...PRIMARY, ...TOOLS, { to: '/saved', label: 'Saved & preferences', icon: Heart }, { to: '/about', label: 'Data sources & methods', icon: Info }].map((n) => (
                <NavLink key={n.to} to={n.to} className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3 py-3 text-base', isActive ? 'bg-sand font-semibold text-burnt' : 'text-earth')}>
                  <n.icon className="h-5 w-5 text-burnt" />
                  {n.label}
                </NavLink>
              ))}
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>

      <main id="main" className="flex-1">
        {children}
      </main>

      <footer className="mt-16 bg-earth text-cream/80">
        <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 font-display text-xl font-semibold text-white">
              <Compass className="h-5 w-5 text-amber" /> Easy Travel
            </div>
            <p className="mt-3 text-sm leading-relaxed">
              Destination research built entirely on free, open and official data. Scores are transparent rule-based calculations, not generative AI, and never a guarantee of safety.
            </p>
          </div>
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-amber">Explore</p>
            <ul className="space-y-2 text-sm">
              {PRIMARY.map((n) => (
                <li key={n.to}>
                  <Link to={n.to} className="hover:text-white">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-amber">Tools</p>
            <ul className="space-y-2 text-sm">
              {TOOLS.map((n) => (
                <li key={n.to}>
                  <Link to={n.to} className="hover:text-white">
                    {n.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/saved" className="hover:text-white">
                  Saved & preferences
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-amber">Data</p>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/about" className="hover:text-white">
                  Sources, methods & licences
                </Link>
              </li>
              <li>Map data © OpenStreetMap contributors</li>
              <li>Advisories: UK FCDO, US State Department, Government of Canada</li>
              <li>World Bank Open Data (CC BY 4.0) · Wikidata · Wikimedia Commons</li>
            </ul>
          </div>
        </Container>
        <div className="border-t border-white/10 py-5 text-center text-xs text-cream/60">Always confirm entry rules and safety advice with official government sources before you travel.</div>
      </footer>
    </div>
  );
}
