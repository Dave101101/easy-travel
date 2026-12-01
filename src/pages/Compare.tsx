import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, X, Trophy } from 'lucide-react';
import { PageHeader, Container, ScoreRing, Loading, Empty, SourceLine } from '../components/ui';
import { CountryPicker } from '../components/CountryPicker';
import { SecurityPill } from '../components/cards';
import { useAllScores, useDataset } from '../hooks/useData';
import { useRates } from '../hooks/useRates';
import { useStore } from '../lib/storage';
import { getCountry } from '../lib/countries';
import { advisoryList, priceLevel } from '../lib/scoring';
import { assessCountry } from '../lib/security';
import { estimateBudget } from '../lib/budget';
import { decodeRequirement, VISA_META } from '../lib/visa';
import { cx, fmtMoney } from '../lib/format';
import type { ReactNode } from 'react';

export default function Compare() {
  const [params, setParams] = useSearchParams();
  const codes = (params.get('c') ?? '').split(',').filter((x) => getCountry(x)).slice(0, 3);
  const { scores, data, loading, passport } = useAllScores();
  const landmarks = useDataset('landmarks-top');
  const fx = useRates();
  const { prefs } = useStore();
  const cur = fx.rates?.[prefs.currency] ? prefs.currency : 'USD';

  const setCodes = (list: string[]) => setParams(list.length ? { c: list.join(',') } : {}, { replace: true });
  const cat = (iso: string, id: string) => scores.get(iso)?.categories.find((c) => c.id === id)?.score ?? null;

  const rows: { label: string; values: (iso: string) => { node: ReactNode; num?: number | null } }[] = useMemo(
    () => [
      { label: 'Overall destination rating', values: (iso) => ({ node: <ScoreRing score={scores.get(iso)?.overall ?? null} size={52} stroke={5} />, num: scores.get(iso)?.overall }) },
      { label: 'Security', values: (iso) => ({ node: <span className="font-semibold">{cat(iso, 'security') ?? '—'}</span>, num: cat(iso, 'security') }) },
      { label: 'Affordability', values: (iso) => ({ node: <span className="font-semibold">{cat(iso, 'affordability') ?? '—'}</span>, num: cat(iso, 'affordability') }) },
      {
        label: `Visa accessibility (${getCountry(passport)?.name} passport)`,
        values: (iso) => {
          const v = data.visa?.passports[passport] ? decodeRequirement(data.visa.passports[passport][data.visa.destinations.indexOf(iso)]) : null;
          return { node: v ? <span className="rounded-full px-2.5 py-1 text-xs font-semibold text-white" style={{ background: VISA_META[v.type].color }}>{VISA_META[v.type].label}{v.days ? ` · ${v.days}d` : ''}</span> : '—', num: cat(iso, 'visa') };
        },
      },
      { label: 'Tourism experience', values: (iso) => ({ node: <span className="font-semibold">{cat(iso, 'tourism') ?? '—'}</span>, num: cat(iso, 'tourism') }) },
      { label: 'Infrastructure', values: (iso) => ({ node: <span className="font-semibold">{cat(iso, 'infrastructure') ?? '—'}</span>, num: cat(iso, 'infrastructure') }) },
      { label: 'Healthcare', values: (iso) => ({ node: <span className="font-semibold">{cat(iso, 'healthcare') ?? '—'}</span>, num: cat(iso, 'healthcare') }) },
      { label: 'Political stability', values: (iso) => ({ node: <span className="font-semibold">{cat(iso, 'stability') ?? '—'}</span>, num: cat(iso, 'stability') }) },
      { label: 'Currency', values: (iso) => ({ node: getCountry(iso)!.currencies.map((c) => `${c.name} (${c.code})`).join(', ') || '—' }) },
      {
        label: 'Average expenses (mid-range, per person per day, estimate)',
        values: (iso) => {
          const pl = priceLevel(data, getCountry(iso)!.iso3);
          if (!pl || !fx.rates) return { node: '—' };
          const r = estimateBudget({ priceLevel: pl.value, travellers: 2, days: 7, style: 'midrange', accommodation: 'hotel', budget: 0, usdToUser: fx.rates[cur] ?? 1 });
          return { node: <span className="font-semibold">{fmtMoney(r.perPersonPerDay, cur)}</span>, num: -r.perPersonPerDay };
        },
      },
      {
        label: 'Popular attractions',
        values: (iso) => ({
          node: (
            <ul className="space-y-1 text-left text-xs">
              {(landmarks.data?.landmarks ?? [])
                .filter((l) => l.country === iso)
                .slice(0, 3)
                .map((l) => (
                  <li key={l.id}>
                    <Link to={`/landmark/${l.id}`} className="hover:text-burnt">
                      {l.name}
                    </Link>
                  </li>
                ))}
            </ul>
          ),
        }),
      },
      {
        label: 'Current travel advisories',
        values: (iso) => {
          const list = advisoryList(data, iso);
          const a = assessCountry(list);
          return {
            node: (
              <div className="space-y-1 text-left text-xs">
                <SecurityPill cls={a.cls} />
                {list.map((x) => (
                  <p key={x.source}>
                    <strong>{x.source.toUpperCase()}:</strong> {x.label}
                  </p>
                ))}
              </div>
            ),
          };
        },
      },
    ],
    [scores, data, passport, fx.rates, cur, landmarks.data], // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <>
      <PageHeader eyebrow="Country comparison" title="Compare destinations side by side" intro="Choose up to three countries. The best value in each row is highlighted." />
      <Container className="py-8">
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-end gap-2">
              <CountryPicker
                className="flex-1"
                label={`Country ${i + 1}`}
                value={codes[i] ?? null}
                exclude={codes.filter((_, j) => j !== i)}
                onChange={(v) => {
                  const next = [...codes];
                  if (v) next[i] = v;
                  else next.splice(i, 1);
                  setCodes(next.filter(Boolean));
                }}
                placeholder={i < codes.length + 1 ? 'Add a country' : 'Add a country'}
              />
              {codes[i] && (
                <button className="chip mb-1" aria-label="Remove" onClick={() => setCodes(codes.filter((_, j) => j !== i))}>
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>
        {codes.length === 0 ? (
          <Empty title="Pick countries to compare" message="Select up to three destinations above.">
            <div className="flex flex-wrap justify-center gap-2">
              {[['NG', 'GH', 'KE'], ['FR', 'IT', 'ES'], ['TH', 'VN', 'ID']].map((set) => (
                <button key={set.join()} className="chip" onClick={() => setCodes(set)}>
                  <Plus className="h-3.5 w-3.5" />
                  {set.map((s) => getCountry(s)!.flag).join(' ')} {set.map((s) => getCountry(s)!.name).join(' · ')}
                </button>
              ))}
            </div>
          </Empty>
        ) : loading ? (
          <Loading label="Calculating…" />
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="w-56 p-4 text-left text-xs uppercase tracking-wider text-muted">Criterion</th>
                  {codes.map((iso) => {
                    const c = getCountry(iso)!;
                    return (
                      <th key={iso} className="p-4 text-center">
                        <Link to={`/country/${c.slug}`} className="hover:text-burnt">
                          <div className="text-4xl">{c.flag}</div>
                          <div className="mt-1 font-display text-lg font-semibold">{c.name}</div>
                        </Link>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const vals = codes.map((iso) => r.values(iso));
                  const nums = vals.map((v) => v.num).filter((n): n is number => n != null);
                  const best = nums.length > 1 ? Math.max(...nums) : null;
                  return (
                    <tr key={r.label} className="border-b border-line/70 last:border-0">
                      <td className="p-4 font-medium text-earth-soft">{r.label}</td>
                      {vals.map((v, i) => (
                        <td key={codes[i]} className={cx('p-4 text-center align-middle', best != null && v.num === best && 'bg-amber-light/40')}>
                          <div className="flex items-center justify-center gap-1.5">
                            {best != null && v.num === best && <Trophy className="h-3.5 w-3.5 text-burnt" />}
                            {v.node}
                          </div>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <SourceLine className="mt-4" source="Destination Intelligence scores, World Bank, official advisories, Passport Index dataset, Wikidata" updated={data.indicators?.fetchedAt} />
      </Container>
    </>
  );
}
