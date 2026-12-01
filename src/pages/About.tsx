import { PageHeader, Container, Section, Loading, SourceLine } from '../components/ui';
import { useDataset } from '../hooks/useData';
import { SOURCE_LABELS, type DataKey } from '../lib/data';
import { CATEGORY_DEFS } from '../lib/scoring';
import { CLASS_META } from '../lib/security';
import { fmtDate, timeAgo } from '../lib/format';
import { CheckCircle2, XCircle } from 'lucide-react';

const SERVICES = [
  ['World Bank Indicators API', 'Population, prices, health, infrastructure, governance', 'Free, no key, CC BY 4.0', 'Snapshot (weekly)'],
  ['GOV.UK Content API (FCDO)', 'UK travel advice incl. regional lists', 'Free, no key, OGL v3', 'Snapshot (every 6 h) + live full text'],
  ['US State Dept (cadataapi.state.gov)', 'US advisory levels and areas', 'Free, no key, public domain', 'Snapshot (every 6 h)'],
  ['Government of Canada open data', 'Canadian advisory levels', 'Free, no key, OGL–Canada', 'Snapshot (every 6 h)'],
  ['geoBoundaries (gbOpen)', 'State / province boundaries', 'Free, no key, open licences per country', 'Live, cached by browser'],
  ['GDELT DOC 2.0 API', 'Global & country news', 'Free, no key, 1 request / 5 s', 'Snapshot + live (throttled)'],
  ['Publisher RSS feeds', 'Headlines with summaries', 'Free; headlines and links only', 'Snapshot'],
  ['Frankfurter v2', 'Exchange rates', 'Free, no key, open source', 'Live (cached 6 h) + snapshot'],
  ['Open-Meteo', 'Forecast & climate normals', 'Free for non-commercial use, no key, CC BY 4.0', 'Live forecast + monthly snapshot'],
  ['GDACS', 'Natural-hazard alerts', 'Free public data', 'Snapshot (every 6 h)'],
  ['Wikidata / Wikipedia / Commons', 'Landmarks, summaries, photos', 'Free; CC0 / CC BY-SA / per-image licences', 'Snapshot + live'],
  ['Passport Index dataset', 'Visa requirements', 'Free, MIT licence', 'Snapshot (daily)'],
  ['OpenStreetMap tiles + Leaflet', 'Map background & map library', 'Free; ODbL attribution; light-use policy', 'Live'],
  ['Natural Earth (world-atlas) + mledoze/countries', 'World shapes, country facts', 'Public domain / ODbL', 'Bundled'],
];

export default function About() {
  const meta = useDataset('meta');
  return (
    <>
      <PageHeader eyebrow="Transparency" title="Data sources, methods & licences" intro="Easy Travel runs entirely on free, open and official data. No paid APIs, no paid AI, no accounts. This page explains where every number comes from and how scores are calculated." />
      <Container>
        <Section title="Data freshness">
          {meta.isLoading ? (
            <Loading />
          ) : (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead className="bg-sand text-left text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="p-3">Dataset</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Last successful update</th>
                    <th className="p-3">Licence</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(meta.data?.sources ?? {}).map(([k, s]) => (
                    <tr key={k} className="border-t border-line">
                      <td className="p-3">
                        <a href={SOURCE_LABELS[k as DataKey]?.url} target="_blank" rel="noreferrer" className="font-semibold hover:text-burnt">
                          {SOURCE_LABELS[k as DataKey]?.name ?? k}
                        </a>
                      </td>
                      <td className="p-3">
                        {s.ok ? (
                          <span className="inline-flex items-center gap-1 text-sec-green"><CheckCircle2 className="h-4 w-4" /> OK</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-terracotta" title={s.error}><XCircle className="h-4 w-4" /> Last refresh failed: showing previous data</span>
                        )}
                      </td>
                      <td className="p-3">{s.fetchedAt ? `${fmtDate(s.fetchedAt, true)} (${timeAgo(s.fetchedAt)})` : 'Never'}</td>
                      <td className="p-3 text-xs text-muted">{SOURCE_LABELS[k as DataKey]?.licence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <SourceLine className="mt-2" source="Snapshot job (GitHub Actions)" updated={meta.data?.generatedAt} />
        </Section>

        <Section title="Destination Intelligence score" eyebrow="Methodology">
          <div id="scoring" className="card space-y-4 p-6 text-earth-soft">
            <p>
              <strong className="text-earth">This is a rule-based calculation, not generative AI.</strong> Each country is scored out of 100 as the weighted average of ten category scores. Every category is built from named, published inputs, each converted to 0–100 using fixed bounds (for example, life expectancy 55 years → 0 and 84 years → 100).
            </p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {CATEGORY_DEFS.map((c) => (
                <li key={c.id} className="rounded-xl border border-line p-3 text-sm">
                  <span className="font-semibold text-earth">
                    {c.label} · {c.weight}%
                  </span>
                  <br />
                  {c.description}
                </li>
              ))}
            </ul>
            <p>
              <strong className="text-earth">Missing data is never invented.</strong> A category with missing inputs is calculated from the inputs that exist, and its confidence drops. The overall score is the weighted mean of the categories that have data, and its confidence is the share of expected inputs available. If confidence is below 45%, or there is no security data, no overall score is shown.
            </p>
            <p>
              <strong className="text-earth">Safety cap:</strong> a destination where any government advises against all travel is capped at 30/100, so strong indicators elsewhere can never make it look like a top destination.
            </p>
            <p>Advisory levels convert to points as: Level 1 = 100, Level 2 = 70, Level 3 = 35, Level 4 = 5. UK FCDO advice is mapped as: no advice against travel = 1; advice against travel to parts = 2 (for the country) with named areas at 3 (all but essential travel) or 4 (all travel); whole-country advice = 3 or 4. Canada’s four levels map directly to 1–4.</p>
          </div>
        </Section>

        <Section title="Regional security classification" eyebrow="Methodology">
          <div className="card space-y-3 p-6 text-earth-soft">
            <p>For each state or province (boundaries from geoBoundaries), every advisory that names the region applies its level; otherwise that advisory’s level for the rest of the country applies. The colour reflects the <strong className="text-earth">most cautious</strong> level. The regional score is 70% × the most cautious level’s points + 30% × the average across publishers.</p>
            <div className="flex flex-wrap gap-3">
              {Object.values(CLASS_META).map((m) => (
                <span key={m.label} className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold" style={{ background: m.color, color: m.text }}>
                  {m.label}
                </span>
              ))}
            </div>
            <p>Grey means no official advisory data, which is never shown as safe. Region-level crime and kidnapping statistics are not available from free, reliable, global open sources, so none are displayed; threat types are those cited in the advisories. “(parts)” means the most severe advice applies only to part of the region.</p>
          </div>
        </Section>

        <Section title="Free services used" eyebrow="Zero-cost policy">
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm">
              <thead className="bg-sand text-left text-xs uppercase tracking-wider text-muted">
                <tr>
                  <th className="p-3">Service</th>
                  <th className="p-3">Used for</th>
                  <th className="p-3">Terms</th>
                  <th className="p-3">How it is used</th>
                </tr>
              </thead>
              <tbody>
                {SERVICES.map((r) => (
                  <tr key={r[0]} className="border-t border-line">
                    {r.map((c, i) => (
                      <td key={i} className={i === 0 ? 'p-3 font-semibold' : 'p-3 text-earth-soft'}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-earth-soft">If any live service is unavailable, the app shows the last saved data with its date and a notice. It never substitutes invented information.</p>
        </Section>

        <Section title="Known limitations">
          <ul className="card list-disc space-y-2 p-6 pl-10 text-sm text-earth-soft">
            <li>Budget figures are model estimates from World Bank price levels, not market prices.</li>
            <li>Visa data comes from a community-maintained open dataset and can lag behind rule changes. Always confirm with official sources.</li>
            <li>Regional ratings rely on how advisories name areas; partial-area advice (e.g. “northern Adamawa”) is flagged but cannot be mapped precisely.</li>
            <li>Opening hours and entry fees appear only where Wikidata records them.</li>
            <li>Open-Meteo’s free API is for non-commercial use; a commercial deployment should self-host Open-Meteo (open source) or use another free source.</li>
            <li>OpenStreetMap’s standard tile server is for light use; high-traffic deployments should switch to a self-hosted or free community tile service such as OpenFreeMap.</li>
          </ul>
        </Section>
      </Container>
    </>
  );
}
