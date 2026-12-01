import { useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Bed, Utensils, Bus, Ticket, ShoppingBag, MoreHorizontal, Users, CalendarDays, Wallet, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { PageHeader, Container, Notice, SourceLine, Loading, Empty } from '../components/ui';
import { CountryPicker } from '../components/CountryPicker';
import { useDataset } from '../hooks/useData';
import { useRates } from '../hooks/useRates';
import { useStore, store } from '../lib/storage';
import { getCountry } from '../lib/countries';
import { priceLevel } from '../lib/scoring';
import { estimateBudget, REFERENCE_DAILY_USD, REFERENCE_NIGHTLY_USD, ELASTICITY, type Accommodation, type Style } from '../lib/budget';
import { cx, fmtMoney, parseAmount } from '../lib/format';

const ICONS = { accommodation: Bed, food: Utensils, transport: Bus, attractions: Ticket, shopping: ShoppingBag, misc: MoreHorizontal };
const COLORS = { accommodation: '#C65D32', food: '#D97745', transport: '#F2B66D', attractions: '#4A3025', shopping: '#8A776B', misc: '#c9b8a6' };

export default function Budget() {
  const [params] = useSearchParams();
  const { prefs } = useStore();
  const [dest, setDest] = useState<string | null>(params.get('dest') ?? null);
  const [budgetText, setBudgetText] = useState('2,000,000');
  const [currency, setCurrency] = useState(prefs.currency || 'NGN');
  const [travellers, setTravellers] = useState(2);
  const [days, setDays] = useState(7);
  const [acc, setAcc] = useState<Accommodation>('hotel');
  const [style, setStyle] = useState<Style>(prefs.style);
  const ind = useDataset('indicators');
  const fx = useRates();
  const c = getCountry(dest);
  const pl = c && ind.data ? priceLevel({ indicators: ind.data }, c.iso3) : null;
  const budget = parseAmount(budgetText) ?? 0;
  const usdToUser = fx.rates?.[currency] ?? null;

  const result = useMemo(() => (pl && usdToUser ? estimateBudget({ priceLevel: pl.value, travellers, days, style, accommodation: acc, budget, usdToUser }) : null), [pl, usdToUser, travellers, days, style, acc, budget]);
  const destCur = c?.currencies[0]?.code;
  const destRate = destCur && fx.rates?.[destCur] && usdToUser ? fx.rates[destCur] / usdToUser : null;
  const codes = Object.keys(fx.rates ?? {}).sort();

  return (
    <>
      <PageHeader eyebrow="Smart travel budget calculator" title="What will your trip cost?" intro="Enter your trip details for an estimated breakdown. Estimates come from a transparent price-level model, not live market prices." />
      <Container className="py-8">
        <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
          <div className="card space-y-4 p-6">
            <CountryPicker label="Destination" value={dest} onChange={setDest} />
            <div className="grid grid-cols-[1fr_120px] gap-3">
              <div>
                <label className="label" htmlFor="bud">Available budget</label>
                <input id="bud" className="input" value={budgetText} onChange={(e) => setBudgetText(e.target.value)} inputMode="decimal" />
              </div>
              <div>
                <label className="label" htmlFor="cur">Currency</label>
                <select id="cur" className="input" value={currency} onChange={(e) => { setCurrency(e.target.value); store.setPrefs({ currency: e.target.value }); }}>
                  {(codes.length ? codes : ['NGN', 'USD']).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="trav"><Users className="mr-1 inline h-3.5 w-3.5" />Travellers</label>
                <input id="trav" type="number" min={1} max={20} className="input" value={travellers} onChange={(e) => setTravellers(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} />
              </div>
              <div>
                <label className="label" htmlFor="days"><CalendarDays className="mr-1 inline h-3.5 w-3.5" />Days</label>
                <input id="days" type="number" min={1} max={120} className="input" value={days} onChange={(e) => setDays(Math.max(1, Math.min(120, Number(e.target.value) || 1)))} />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="acc">Accommodation preference</label>
              <select id="acc" className="input" value={acc} onChange={(e) => setAcc(e.target.value as Accommodation)}>
                <option value="hostel">Hostel (per bed)</option>
                <option value="guesthouse">Guesthouse / B&B</option>
                <option value="hotel">Hotel</option>
                <option value="apartment">Apartment rental</option>
                <option value="resort">Resort</option>
              </select>
            </div>
            <div>
              <span className="label">Travel style</span>
              <div className="grid grid-cols-3 gap-2">
                {(['budget', 'midrange', 'luxury'] as Style[]).map((s) => (
                  <button key={s} onClick={() => { setStyle(s); store.setPrefs({ style: s }); }} className={cx('rounded-xl border px-3 py-2 text-sm font-semibold', style === s ? 'border-burnt bg-burnt text-white' : 'border-line bg-white')}>
                    {s === 'midrange' ? 'Mid-range' : s[0].toUpperCase() + s.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {!c ? (
              <Empty title="Choose a destination to start" message="Your estimate will appear here." />
            ) : ind.isLoading || fx.loading ? (
              <Loading label="Loading price data…" />
            ) : !pl ? (
              <Notice tone="warn">The World Bank does not publish the price-level data needed to estimate costs for {c.name}, so no estimate is shown.</Notice>
            ) : !usdToUser ? (
              <Notice tone="warn">No exchange rate is available for {currency}. Choose another currency.</Notice>
            ) : result ? (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="card p-5">
                    <p className="label">Estimated total</p>
                    <p className="font-display text-3xl font-semibold">{fmtMoney(result.total, currency)}</p>
                    <p className="text-xs text-muted">{fmtMoney(result.perPersonPerDay, currency)} per person per day</p>
                  </div>
                  <div className="card p-5">
                    <p className="label">Daily allowance</p>
                    <p className="font-display text-3xl font-semibold">{fmtMoney(result.dailyAllowance, currency)}</p>
                    <p className="text-xs text-muted">your budget ÷ {days} days</p>
                  </div>
                  <div className={cx('card p-5', result.remaining < 0 ? 'border-terracotta bg-[#fbe6dc]' : 'border-sec-green/40 bg-[#e8f3ea]')}>
                    <p className="label">{result.remaining < 0 ? 'Shortfall' : 'Remaining budget'}</p>
                    <p className="flex items-center gap-2 font-display text-3xl font-semibold">
                      {result.remaining < 0 ? <AlertTriangle className="h-6 w-6 text-terracotta" /> : <CheckCircle2 className="h-6 w-6 text-sec-green" />}
                      {fmtMoney(Math.abs(result.remaining), currency)}
                    </p>
                    <p className="text-xs text-muted">{result.remaining < 0 ? 'Consider fewer days or a lower travel style' : 'Buffer for flights, visas and emergencies'}</p>
                  </div>
                </div>
                <div className="card p-6">
                  <p className="eyebrow mb-4">Estimated breakdown for {c.flag} {c.name}</p>
                  <div className="mb-5 flex h-4 overflow-hidden rounded-full">
                    {result.lines.map((l) => (
                      <div key={l.id} style={{ width: `${(l.total / result.total) * 100}%`, background: COLORS[l.id] }} title={l.label} />
                    ))}
                  </div>
                  <ul className="divide-y divide-line">
                    {result.lines.map((l) => {
                      const Icon = ICONS[l.id];
                      return (
                        <li key={l.id} className="flex items-center gap-3 py-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg text-white" style={{ background: COLORS[l.id] }}>
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="flex-1 text-sm font-medium">{l.label}</span>
                          <span className="text-sm text-muted">{Math.round((l.total / result.total) * 100)}%</span>
                          <span className="w-36 text-right font-semibold">{fmtMoney(l.total, currency)}</span>
                        </li>
                      );
                    })}
                  </ul>
                  {destRate && destCur !== currency && (
                    <p className="mt-3 text-sm text-earth-soft">
                      In local currency: about <strong>{fmtMoney(result.total * destRate, destCur!)}</strong>.
                    </p>
                  )}
                </div>
                <Notice>
                  <strong>These are estimates, not market prices.</strong> Method: reference daily costs at US price levels (below) × {c.name}’s price level ({Math.round(pl.value * 100)}% of US, World Bank {pl.year}) raised to the power {ELASTICITY} (= ×{result.multiplier.toFixed(2)}), because prices that visitors pay vary less between countries than local prices. Flights, visas and insurance are not included. Check current prices before booking.
                </Notice>
                <details className="card p-5 text-sm">
                  <summary className="cursor-pointer font-semibold">Model assumptions (reference costs in USD at US price levels)</summary>
                  <table className="mt-3 w-full text-left text-xs">
                    <thead className="text-muted">
                      <tr>
                        <th className="py-1">Item</th>
                        <th>Budget</th>
                        <th>Mid-range</th>
                        <th>Luxury</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(['food', 'transport', 'attractions', 'shopping', 'misc'] as const).map((k) => (
                        <tr key={k} className="border-t border-line">
                          <td className="py-1 capitalize">{k} (per person per day)</td>
                          <td>${REFERENCE_DAILY_USD.budget[k]}</td>
                          <td>${REFERENCE_DAILY_USD.midrange[k]}</td>
                          <td>${REFERENCE_DAILY_USD.luxury[k]}</td>
                        </tr>
                      ))}
                      {(Object.keys(REFERENCE_NIGHTLY_USD) as Accommodation[]).map((k) => (
                        <tr key={k} className="border-t border-line">
                          <td className="py-1 capitalize">{k} ({REFERENCE_NIGHTLY_USD[k].perBed ? 'per bed' : 'per room of 2'} per night)</td>
                          <td>${REFERENCE_NIGHTLY_USD[k].usd.budget}</td>
                          <td>${REFERENCE_NIGHTLY_USD[k].usd.midrange}</td>
                          <td>${REFERENCE_NIGHTLY_USD[k].usd.luxury}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
                <SourceLine source="World Bank price levels (CC BY 4.0); exchange rates from Frankfurter" href="https://data.worldbank.org" updated={ind.data?.fetchedAt} />
                <p className="text-sm">
                  <Link to={`/country/${c.slug}/costs`} className="font-semibold text-burnt hover:underline">
                    See {c.name}’s cost of living data →
                  </Link>
                </p>
              </>
            ) : null}
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <Wallet className="h-3.5 w-3.5" /> Your inputs are not stored or sent anywhere.
            </p>
          </div>
        </div>
      </Container>
    </>
  );
}
