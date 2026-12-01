# Easy Travel: Technology Cost Audit

**Last updated:** 1 December 2026 (after building and testing the application)
**Policy:** Strict Zero-Cost Development Policy. The total required operating expenditure is **zero**.

Every external service below was called from the build environment during development to confirm it works without a key or payment, and to check whether a browser is allowed to call it (CORS). Free tiers change, so re-check before a large launch.

## 1. Verdict

**The application runs at zero cost.** It needs no credit card, no subscription, no promotional credits, no API keys, no database and no server functions.

Changes made because of this audit:

| Finding | What was done |
|---|---|
| **REST Countries now requires an API key** (free tier about 1,000 requests a month) | Not used. Country facts are bundled from the open **mledoze/countries** dataset (ODbL), the same data REST Countries was built on, so they make zero requests. |
| **US advisories, Canada advisories, RSS feeds and GDACS do not allow browser (CORS) requests** | Fetched by a free scheduled GitHub Action into static JSON snapshots. |
| **GDELT allows 1 request every 5 seconds** | The snapshot job waits 6.5 s between requests. In the browser, a queue spaces country searches 5.5 s apart and caches results for 30 minutes. |
| **Open-Meteo counts long history requests as many calls** (10,000 a day free) | Climate normals use 5 years per country, capped at 60 countries per run. Normals never change, so the file fills itself over a few days and then needs no more requests. |
| **Wikimedia rate-limits heavy automated use** | The snapshot job sends a descriptive User-Agent, waits between requests and stops early when rate-limited. Browser requests come from each visitor's own connection. |
| **GitHub Pages needs a public repository** on the free plan | This repo is private: deploy to Vercel Hobby or Cloudflare Pages, or make the repo public to use GitHub Pages. |

## 2. Technology cost audit table

Legend: ✅ genuinely free and open · 🟡 free, but with stated limits · ⛔ not used

| # | Service | What it does | Free? | Registration | Payment details | Usage restrictions | If it becomes unavailable |
|---|---|---|---|---|---|---|---|
| 1 | React 19, Vite, TypeScript, Tailwind CSS 4, Framer Motion, Lucide, TanStack Query, React Router | Application framework and UI | ✅ MIT/ISC open source | No | No | Keep licence notices | Bundled: no runtime dependency |
| 2 | **Leaflet** | Maps | ✅ BSD-2 | No | No | None | Bundled. (`react-leaflet` v5 uses the non-OSI Hippocratic licence, so it was **not** used.) |
| 3 | Fraunces & Inter via `@fontsource` | Typography | ✅ SIL OFL | No | No | None | Self-hosted in the build |
| 4 | **mledoze/countries** (`world-countries`) + `countries-and-timezones` | Country facts and time zones | ✅ ODbL / MIT | No | No | Attribution | Bundled local JSON |
| 5 | **Natural Earth** via `world-atlas` | World country shapes | ✅ Public domain | No | No | None | Bundled, loaded only on map pages |
| 6 | **OpenStreetMap tiles** | Map background | 🟡 Free under the OSM tile usage policy | No | No | Attribution required. Light use only, with no bulk or offline downloads. Heavy use can be blocked. | Country and region shapes still render, with a notice. For high traffic, switch to OpenFreeMap or self-hosted tiles. |
| 7 | **geoBoundaries gbOpen API** | State/province boundaries | ✅ Free, no key, CORS ✓ | No | No | Licence varies per country (shown in-app) | Error state; country-level advice still shown |
| 8 | **World Bank Indicators API** | 19 indicators (prices, health, infrastructure, tourism, governance) | ✅ Free, no key, CC BY 4.0 | No | No | Attribution; no implied endorsement | Previous snapshot kept, with its date shown |
| 9 | **GOV.UK Content API (FCDO)** | UK advice, regional lists, full text | ✅ Free, no key, OGL v3, CORS ✓ | No | No | Attribution | Snapshot + cached live text |
| 10 | **US State Dept** `cadataapi.state.gov` | US levels 1–4 and named areas | ✅ Free, public domain (no CORS) | No | No | Link to official page | Previous snapshot kept |
| 11 | **Government of Canada** travel open data | Canadian advisory levels | ✅ Free, OGL–Canada (no CORS) | No | No | Attribution | Previous snapshot kept |
| 12 | **GDACS** | Natural-hazard alerts | ✅ Free public data | No | No | Attribution | Previous snapshot kept |
| 13 | **GDELT DOC 2.0** | Global and country news | 🟡 Free, no key, max 1 request per 5 s | No | No | Headlines and links | Snapshot news is shown, filtered to the country, with a notice |
| 14 | **Publisher RSS feeds** (BBC, Al Jazeera, Guardian, DW, NPR) | Headlines with summaries | 🟡 Free to read; content is copyrighted | No | No | Only headline, short summary and link shown. Some feeds' terms allow only non-commercial use. | Each feed fails independently |
| 15 | **Frankfurter v2** | Exchange rates (covers NGN) | ✅ Free, no key, open source, CORS ✓ | No | No | Fair-use rate limiting | LocalStorage cache, then snapshot, always with dates |
| 16 | **Open-Meteo** | Live forecast and climate normals | 🟡 Free for **non-commercial** use, no key, CC BY 4.0 | No | No | About 10,000 weighted calls a day | Cached forecast; climate from snapshot. Commercial use: self-host Open-Meteo (open source). |
| 17 | **Wikidata / Wikipedia / Wikimedia Commons** | Landmarks, summaries, photos, opening hours and fees | ✅ Free, CC0 / CC BY-SA / per-image licences | No | No | Credit photographers; descriptive User-Agent | Snapshot directory; placeholders, never substitute photos |
| 18 | **Wikimedia pageviews API** | “Trending” signals | ✅ Free, CC0 | No | No | Rate limits | Home falls back to “most documented” and says so |
| 19 | **Passport Index dataset** (raw.githubusercontent.com) | Visa requirements | ✅ MIT licence | No | No | Community-maintained, may lag | Previous snapshot kept, with its date shown |
| 20 | **GitHub Actions** | Scheduled data refresh and CI | ✅ Free (private repo: 2,000 min/month; this uses about 500) | Existing account | No | 60-day inactivity rule for public repos (data commits count as activity) | Site keeps serving the last snapshot with visible dates |
| 21 | **Vercel Hobby** | Hosting (private repo) | 🟡 Free | Yes | **No** | Personal, non-commercial use. The account is paused, not billed, if limits are exceeded. | GitHub Pages or Cloudflare Pages (static build, nothing host-specific) |
| 22 | **GitHub Pages** | Hosting | ✅ Free for public repos | No | No | Public repo required on the free plan | Vercel or Cloudflare Pages |
| — | REST Countries | Country API | ⛔ Requires a key now | — | — | — | Replaced by #4 |
| — | ACLED and other security event data | Incident data | ⛔ Account and redistribution terms | — | — | — | Official advisories (#9–11) |
| — | Any paid AI, news, maps, currency, image, database or auth service | — | ⛔ Excluded | — | — | — | — |

## 3. Limitations stated honestly

- **Regional crime and kidnapping statistics:** no free, reliable, global, sub-national open dataset exists. The app shows national homicide data (UNODC via World Bank) and the threat types that official advisories cite for each region. It does not invent counts.
- **Official immigration websites:** no free global dataset exists. The app links official government travel-advice pages for every destination (UK FCDO, Canada) and a curated list of official immigration and e-visa portals for about 60 destinations. Those links are labelled as not checked automatically.
- **Costs:** estimates from World Bank price levels, clearly labelled. Market prices would require paid data.
- **Weather warnings:** no free global feed of official national warnings. The app shows GDACS alerts and flags extreme values computed from the forecast, labelled as computed.
