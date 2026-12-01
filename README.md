# Easy Travel: Global Tourism Discovery & Travel Intelligence

A premium, mobile-first platform for researching destinations: country profiles, attractions, visa requirements, **country and state/province-level security**, live news, weather, costs, currency conversion and personalised trip assessments.

**Zero operating cost.** Everything runs on free, open and official data, with no paid APIs, no paid AI, no database, no login and no server functions. See [COST-AUDIT.md](COST-AUDIT.md).

## Features

| Section | What it does | Data |
|---|---|---|
| **Home** | Hero search, trending countries, popular destinations, recommendations, hidden gems, trending attractions, visa-friendly destinations, live news, guides, recently explored | All sources below |
| **Country explorer** (`/countries`, `/country/:code`) | Facts, population, languages, currency, time zones, climate and best time to visit, tourism overview, infrastructure, healthcare, transport, culture, cost of living, tourist spend, attractions, overall rating. Tabs for score, security, visa, attractions, weather, costs and news | mledoze/countries, World Bank, Wikipedia, Wikidata, Open-Meteo |
| **Destination Intelligence** | Transparent, weighted, rule-based score (0–100) across 10 categories, with inputs, sources, years, confidence and missing data shown. **Not generative AI.** | World Bank, advisories, GDACS, Passport Index, Wikidata |
| **Security** (`/security/:code`) | Country rating plus an interactive **state/province map** (e.g. Nigeria's 36 states + FCT). Each region has a rating, a classification, the advisory passages quoted, threat types, hazard alerts and recent news | UK FCDO, US State Dept, Gov. of Canada, geoBoundaries, GDACS, GDELT |
| **News** (`/news`) | 10 categories, trending terms, and a live feed for every country | GDELT, BBC and other RSS feeds |
| **Visa explorer** (`/visa`) | Passport selector (default 🇳🇬 Nigeria): visa-free, on arrival, e-visa, embassy and conditional entry, with stay, process, official links, last verification date and an accessibility score | Passport Index dataset |
| **Landmarks** (`/landmarks`) | About 5,800 landmarks in 10 categories, with photos, history, opening hours and fees where recorded, best time, nearby attractions and a map | Wikidata, Wikipedia, Wikimedia Commons |
| **Currency** (`/currency`) | Accepts amounts like “$10,000” and covers NGN, USD, GBP, EUR, JPY, CAD, AUD, ZAR and more, with rate dates | Frankfurter |
| **Budget calculator** (`/budget`) | Accommodation, food, transport, attractions, shopping and misc estimates; total, daily allowance and remaining budget, **clearly marked as estimates** | World Bank price levels + Frankfurter |
| **Compare** (`/compare`) | Up to 3 countries side by side | All of the above |
| **World map** (`/map`) | Leaflet + OpenStreetMap, with score, security, trending and landmark layers, linking to profiles and regional maps | Natural Earth, OSM |
| **Guides** (`/guides`) | 8 rule-based guides that update with the data | All of the above |
| **Weather** | Live 7-day forecast, computed forecast extremes, GDACS hazard alerts and climate chart | Open-Meteo, GDACS |
| **Saved** (`/saved`) | Favourite countries and landmarks, trip list with notes, passport, currency, style and interests, **stored only in LocalStorage** | n/a |
| **Should I travel there?** | Personal assessment of advantages, disadvantages and concerns across security, visa, cost, weather, news, attractions, regional differences and advisories | All of the above |
| **About** (`/about`) | Data freshness, methodology, licences and limitations | n/a |

## Architecture

```
GitHub Actions (every 6 h, free)         Static host (Vercel Hobby / GitHub Pages)
scripts/snapshot.ts ──► public/data/*.json ──► React app (Vite build)
  advisories, news, hazards, indicators,        ├─ reads snapshots (fast, always available)
  visa, landmarks, climate, trending, rates     └─ live, keyless, CORS-friendly calls with cache:
                                                   Frankfurter, Open-Meteo, GDELT (throttled),
                                                   Wikipedia, Wikidata, Commons, GOV.UK, geoBoundaries
```

- **Fallbacks:** live data is cached in LocalStorage. If a source fails, the last saved copy is shown with its date and a notice. If a snapshot source fails, the previous file is kept and `meta.json` records the failure, which the About page shows. Nothing is ever invented.
- **No secrets:** no API keys anywhere, and none needed.
- **Code map:** `src/lib/` (data, scoring, security, budget, climate, visa, parsers), `src/components/` (UI, maps, panels), `src/pages/` (routes), `scripts/` (snapshot and country-data builders), `tests/` (unit tests), `e2e/` (browser checks).

## Run locally

```bash
npm install
npm run dev            # http://localhost:5173
npm test               # unit tests (parsers, scoring, security, budget, climate, visa)
npm run build          # type-check + production build into dist/
npm run snapshot       # refresh public/data (or: npm run snapshot -- news advisories)
```

Browser checks (need Playwright installed): `npx vite preview --port 4173` and then `node e2e/flows.cjs` and `node e2e/smoke.cjs`.

## Deploy for free

**Option A: Vercel Hobby (works with this private repo).** Import the repo at vercel.com/new. No environment variables are needed; `vercel.json` sets the SPA rewrites and caching. Each data commit from the Action triggers a redeploy. Hobby is for personal, non-commercial use.

**Option B: GitHub Pages.** Free for **public** repositories. Make the repo public, set Pages → Source to “GitHub Actions”, and add the repository variable `DEPLOY_PAGES=true`. `.github/workflows/pages.yml` builds with the right base path and redeploys after each data refresh.

**Option C: Cloudflare Pages** (free; allows commercial use). Build command `npm run build`, output `dist`.

The data refresh runs automatically via `.github/workflows/snapshot.yml` (every 6 h). You can also run it manually from the Actions tab.

## Data licences & attribution

World Bank Open Data (CC BY 4.0) · UK FCDO travel advice (Open Government Licence v3.0) · US Department of State (public domain) · Government of Canada (OGL–Canada) · geoBoundaries (per-country open licences, shown in-app) · GDACS · GDELT Project · Frankfurter · Open-Meteo (CC BY 4.0) · Wikidata (CC0) · Wikipedia (CC BY-SA 4.0) · Wikimedia Commons (per-image licences, credited on each landmark page) · Passport Index dataset by Ilya Ilyankou (MIT) · mledoze/countries (ODbL 1.0) · Natural Earth via world-atlas (public domain) · © OpenStreetMap contributors (ODbL) · Leaflet (BSD-2).

**Disclaimer:** scores and classifications summarise official advisories and published indicators. They are not a guarantee of safety. Always read the official advisories and confirm entry requirements with the destination's authorities before travelling.
