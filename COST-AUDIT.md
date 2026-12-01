# Easy Travel: Technology Cost Audit

**Audit date:** 1 December 2026
**Policy:** Strict Zero-Cost Development Policy (section 17). The total required operating expenditure is **zero**.

Free tiers and terms change. Before launch, check every row against the provider's own page (see [Sources](#sources)).
Items marked *verify at build* were confirmed from documentation only. A live request from the build sandbox was blocked by its network policy, so they still need a live check.

---

## 1. Verdict

**Easy Travel can be built and run at zero cost.** No service in this plan needs a credit card, a subscription or promotional credits.

The audit changed three things in the original plan:

| Finding | What changes |
|---|---|
| **REST Countries now needs an API key.** Its free tier is about 1,000 requests a month, and the old keyless v3.1 API is retired. | Do **not** call it at runtime. Bundle the open **mledoze/countries** dataset (ODbL 1.0) as a local JSON file instead. It is the same kind of data, and it makes zero requests. |
| **OpenStreetMap's own tile server is not for production apps.** Its usage policy allows blocking without notice for heavy use. | Use **OpenFreeMap** tiles (no key, no registration, no stated limits). If tiles fail, fall back to a **bundled GeoJSON country map** that needs no tile server. |
| **Most live sources can't be called from a browser** (CORS, rate limits, User-Agent rules), and calling them from every visitor's browser multiplies requests. | Use a **scheduled data snapshot** (section 3). A free GitHub Actions job fetches each source a few times a day, saves timestamped JSON, and the static site serves only that JSON. |

---

## 2. Technology cost audit table

Legend: ✅ genuinely free and open · 🟡 free, but with limits or conditions · ⛔ excluded

| # | Service | What it does | Free? | Registration? | Payment details? | Usage restrictions | If it becomes unavailable |
|---|---|---|---|---|---|---|---|
| 1 | **React, Vite, TypeScript, Tailwind CSS, Framer Motion** | UI, build, styling, animation | ✅ Open source (MIT) | No | No | Keep licence notices | Bundled at build time. No runtime dependency. |
| 2 | **Lucide Icons** | Icons | ✅ Open source (ISC) | No | No | None | Bundled |
| 3 | **Self-hosted fonts** (`@fontsource/*`) | Typography | ✅ SIL Open Font License | No | No | None | Bundled. Falls back to system fonts. |
| 4 | **Leaflet** (+ `@maplibre/maplibre-gl-leaflet` for vector tiles) | Interactive maps | ✅ Open source (BSD) | No | No | None | Bundled |
| 5 | **OpenFreeMap** tiles | Map background | 🟡 Free public instance | **No** | **No** | No stated view or request limits. OSM attribution required ("© OpenStreetMap contributors"). A free community service, so future limits are possible. | Bundled simplified world GeoJSON (row 13) drawn by Leaflet with no tiles. The map still shows countries and regions, with a "detailed map unavailable" notice. |
| 6 | **OpenStreetMap standard tiles** (`tile.openstreetmap.org`) | Map background | 🟡 Free, under a strict usage policy | No | No | No heavy use. Bulk or offline download is prohibited. Attribution required. Access can be blocked without notice. | **Not used as primary.** Emergency fallback only for low traffic. |
| 7 | **mledoze/countries** dataset | Country names, ISO codes, capitals, currencies, languages, calling codes, neighbours, flags (emoji) | ✅ Open data (ODbL 1.0) | No | No | Attribution required. Changes to the data must be shared under ODbL. | It is a **local file**, so nothing can fail at runtime. |
| 8 | **REST Countries** | Country information API | 🟡 Now **requires an API key**. Free tier about 1,000 requests a month. 429 errors above 20 requests per 10 seconds. | **Yes** | No | Monthly cap, key needed | ⛔ **Not used.** Row 7 replaces it. |
| 9 | **World Bank Indicators API (v2)** | Population, GDP per head, inflation and other indicators | ✅ Free. Data licensed **CC BY 4.0**. | No | No | Attribution required. Must not imply World Bank endorsement. Some third-party indicators carry their own terms. | Data changes yearly, so a weekly snapshot is plenty. Show the last snapshot with its data year. |
| 10 | **GDELT DOC 2.0 API** | Recent news coverage per country | 🟡 Free, no key | No | No | Rate-limited (reported as about 1 request every 5 seconds, with unpredictable 429 errors). Fetched only by the snapshot job, never from the browser. | Show the last snapshot with "News last updated …" and a "live news unavailable" notice. |
| 11 | **Publisher RSS feeds** (chosen reputable outlets) | Headlines and links | 🟡 Free to read. Content is copyrighted. | No | No | Show **headline, source, date and link only**, never full articles. Each publisher's feed terms apply (some allow only non-commercial use). Usually no CORS, so the snapshot job fetches them. | Drop the failing feed and keep the others. Show each feed's last successful time. |
| 12 | **Frankfurter** (`api.frankfurter.dev`) | Exchange rates | ✅ Free, no key, open source | No | No | No quota, but rate-limited against abuse. Rates are daily reference rates, not live trading rates. Coverage claimed at 228 currencies from 106 central banks *(verify the currencies needed at build)*. | Show the last snapshot with "Rates as of [date]". If a currency is not covered, say so; never estimate a rate. |
| 13 | **Natural Earth** + **geoBoundaries (gbOpen)** | Country and regional boundaries (GeoJSON) | ✅ Natural Earth is public domain. 🟡 geoBoundaries licences vary per country (CC BY 4.0, ODbL, CC BY-SA, national licences). | No | No | Check and record each geoBoundaries file's licence from its metadata (`licenseSource`). Simplify the files to keep them small. | Local files. If a country has no open regional boundary, show the country outline only. |
| 14 | **UK FCDO travel advice** (GOV.UK Content API) | Official advisories | ✅ Free, no key, JSON | No | No | Crown copyright, generally reusable under the Open Government Licence *(verify)*. Attribution required. | Last snapshot, with the advisory's own "updated" date and a link to the official page. |
| 15 | **US State Department travel advisories** (`cadataapi.state.gov/api/TravelAdvisories`) | Official advisory levels 1–4 | ✅ Free US-government data | No | No | Link to the official page. *Verify the JSON fields at build.* | Same as row 14 |
| 16 | **Government of Canada travel advice** (open-data JSON) | Official advisories | ✅ Free. Open Government Licence – Canada. | No | No | Attribution required | Same as row 14 |
| 17 | **Wikimedia Commons API** | Destination photos | ✅ Free, no key | No | No | **Every image has its own licence** (CC BY, CC BY-SA, public domain, and others). Show author, licence and source link. The snapshot job must send a descriptive User-Agent. Request thumbnails at display size only. | Show a neutral placeholder. Never substitute an unrelated photo. |
| 18 | **Rule-based scoring engine** (own TypeScript) | Travel "readiness" or risk scores | ✅ Own code | No | No | Must be labelled a **calculated score from stated rules**, not AI. Show the inputs and weights. Missing inputs are shown as "no data" and are not guessed. | Runs locally. If an input is missing, the score shows reduced confidence rather than a made-up value. |
| 19 | **GitHub** (repository + **Actions** for snapshots) | Source code; scheduled data refresh | ✅ Public repo: Actions minutes free. 🟡 Private repo on GitHub Free: 2,000 minutes a month. | Yes (already have) | No | The snapshot job uses about 1–2 minutes per run. Four runs a day is about 120–240 minutes a month, within even the private limit. In public repos, scheduled workflows are disabled after 60 days without repository activity. | If Actions stops, the site keeps serving the last snapshot with visible "last updated" dates. |
| 20 | **Hosting: Cloudflare Pages** (recommended) | Serves the static site | 🟡 Free plan | Yes (email) | **No** *(verify at sign-up)* | 500 builds a month, 20,000 files, 25 MiB per file, unlimited bandwidth and requests. Works with private repos. | Rebuild on GitHub Pages or Vercel. It is a plain static site, so nothing is host-specific. |
| 21 | **Hosting: GitHub Pages** | Serves the static site | ✅ Free for **public** repos on GitHub Free | No (uses GitHub) | No | **Private repos need GitHub Pro (paid).** This repo is currently private. | Cloudflare Pages |
| 22 | **Hosting: Vercel Hobby** | Serves the static site | 🟡 Free | Yes | No | **Personal, non-commercial use only.** The account is **paused** if limits are exceeded. | Cloudflare Pages or GitHub Pages |
| — | **ACLED** conflict data | Security events | ⛔ Excluded | Requires an account | — | Account required, with redistribution conditions | Official advisories (rows 14–16) are the security source |
| — | Paid AI, news, maps, currency, stock-photo or database services | — | ⛔ Excluded by policy | — | — | — | — |

**Serverless functions:** none. **Database:** none (static JSON). **Authentication:** none needed for a read-only travel app.

---

## 3. Architecture that keeps it at zero

```
 GitHub Actions (cron, e.g. every 6 h)          Static host (Cloudflare Pages / GitHub Pages)
 ┌───────────────────────────────────┐          ┌───────────────────────────────────────────┐
 │ fetch advisories, GDELT, RSS,     │  commit  │ React app (Vite build)                    │
 │ Frankfurter, World Bank, Commons  ├─────────►│ /data/*.json  ← snapshots + fetchedAt     │
 │ validate → write JSON + fetchedAt │          │ /data/static/ ← countries, boundaries     │
 │ keep previous file on any failure │          │ map tiles: OpenFreeMap → GeoJSON fallback │
 └───────────────────────────────────┘          └───────────────────────────────────────────┘
```

- **Visitors' browsers never call the rate-limited APIs.** Request volume stays fixed, however many people use the site.
- **Every snapshot records `fetchedAt`, `source`, `status` and `licence`.** The UI shows "Last updated …" from these fields.
- **If a source fails, the job keeps the previous file** and records the failure. The site keeps the last good data and shows a "live data temporarily unavailable" notice.
- **Invalid or empty responses are rejected**, so an empty response never overwrites good data.

## 4. Fallback rules (mandatory)

| Situation | What the user sees |
|---|---|
| A source is down, rate-limited or has changed its terms | The last good snapshot, its date, and a notice that live data is unavailable |
| A source has never succeeded for a country | "No data available from [source]". Nothing is invented. |
| Map tiles fail | GeoJSON outline map with a notice |
| An image fails | A neutral placeholder |
| A snapshot JSON file fails to load | The app still renders using the local datasets (countries, boundaries) and shows section-level notices. No crash. |

## 5. Cost controls

- No serverless functions, no database, no background polling in the browser.
- Data is refreshed by the snapshot job only. Exchange rates update daily, World Bank data weekly, and advisories and news a few times a day.
- Browser cache headers on the snapshot JSON files. Hashed, cached app assets.
- Images are requested as Wikimedia thumbnails at display width, and lazy-loaded.
- Boundary GeoJSON is simplified, and loaded only per country when needed.
- No service with an automatic paid upgrade is connected.

## 6. Decisions needed before implementation

1. **Hosting and repo visibility.** The repo is private, so GitHub Pages would need a paid plan. Choose one:
   - **A.** Make the repo public and use GitHub Pages plus Actions. Everything is on GitHub and completely free.
   - **B.** Keep it private and use **Cloudflare Pages**, which is free and works with private repos.
2. **Commercial or personal?** If Easy Travel will make money (ads, bookings, subscriptions), Vercel Hobby is ruled out, and each RSS feed's terms must allow commercial use.
3. **The rest of the specification.** This audit covers section 17. The features in sections 1–16 decide which of the rows above are actually needed.

## Sources

- REST Countries docs (key requirement, free tier): https://restcountries.com/docs
- mledoze/countries (ODbL): https://github.com/mledoze/countries
- World Bank dataset terms: https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets · https://data.worldbank.org/summary-terms-of-use
- GDELT DOC 2.0 API: https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/ · rate limiting: https://blog.gdeltproject.org/?p=15416
- Frankfurter: https://frankfurter.dev/
- OSM tile usage policy: https://operations.osmfoundation.org/policies/tiles/
- OpenFreeMap: https://openfreemap.org · https://github.com/hyperknot/openfreemap
- geoBoundaries: https://github.com/wmgeolab/geoBoundaries
- GOV.UK Content API: https://content-api.publishing.service.gov.uk/ · https://www.gov.uk/api/content/foreign-travel-advice
- US State Dept data API: https://cadataapi.state.gov/
- Canada travel advice open data: https://open.canada.ca/data/en/dataset/bef2ebb3-ca9a-485f-aaff-5dc36eb89426
- GitHub Actions billing: https://docs.github.com/en/actions/reference/usage-limits-billing-and-administration
- GitHub Pages availability: https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site
- Cloudflare Pages limits: https://developers.cloudflare.com/pages/platform/limits
- Vercel Hobby plan: https://vercel.com/docs/accounts/plans/hobby
