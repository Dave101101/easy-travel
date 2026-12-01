import { useMemo, useState } from 'react';
import { ArrowLeftRight, RefreshCw } from 'lucide-react';
import { PageHeader, Container, Loading, ErrorState, Notice, SourceLine } from '../components/ui';
import { CountryPicker } from '../components/CountryPicker';
import { useRates } from '../hooks/useRates';
import { useStore, store } from '../lib/storage';
import { getCountry } from '../lib/countries';
import { fmtMoney, fmtNumber, fmtDate, parseAmount } from '../lib/format';

const FEATURED = ['NGN', 'USD', 'GBP', 'EUR', 'JPY', 'CAD', 'AUD', 'ZAR', 'GHS', 'KES', 'AED', 'CNY', 'INR', 'CHF'];

function CurrencySelect({ value, onChange, codes, names, label }: { value: string; onChange: (v: string) => void; codes: string[]; names: Record<string, string>; label: string }) {
  const featured = FEATURED.filter((c) => codes.includes(c));
  const others = codes.filter((c) => !FEATURED.includes(c)).sort();
  return (
    <div>
      <label className="label">{label}</label>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        <optgroup label="Popular">
          {featured.map((c) => (
            <option key={c} value={c}>
              {c} – {names[c] ?? c}
            </option>
          ))}
        </optgroup>
        <optgroup label="All currencies">
          {others.map((c) => (
            <option key={c} value={c}>
              {c} – {names[c] ?? c}
            </option>
          ))}
        </optgroup>
      </select>
    </div>
  );
}

export default function Currency() {
  const fx = useRates();
  const { prefs } = useStore();
  const [amountText, setAmountText] = useState('$10,000');
  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState(prefs.currency || 'NGN');
  const [dest, setDest] = useState<string | null>(null);
  const amount = parseAmount(amountText);
  const codes = useMemo(() => Object.keys(fx.rates ?? {}), [fx.rates]);
  const result = amount != null ? fx.convert(amount, from, to) : null;
  const unit = fx.convert(1, from, to);

  const pickDestination = (iso: string | null) => {
    setDest(iso);
    const cur = getCountry(iso)?.currencies[0]?.code;
    if (cur) setTo(cur);
  };
  const destCur = getCountry(dest)?.currencies[0];
  const destUnsupported = destCur && fx.rates && !fx.rates[destCur.code];

  return (
    <>
      <PageHeader eyebrow="Currency converter" title="Convert any currency" intro="Daily reference rates published by central banks and official institutions, via the free Frankfurter API. Rates are for reference; your bank or exchange bureau will apply its own rate and fees." />
      <Container className="py-8">
        {fx.loading ? (
          <Loading label="Loading exchange rates…" />
        ) : !fx.rates ? (
          <ErrorState title="Exchange rates are unavailable" message={fx.error ?? 'No live or saved rates could be loaded.'} onRetry={fx.refetch} />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
            <div className="card p-6">
              {fx.origin !== 'live' && (
                <Notice tone="stale" className="mb-4">
                  Live rates are temporarily unavailable. Showing {fx.origin === 'cache' ? 'your last downloaded' : 'the last saved'} rates from {fmtDate(fx.date)}.
                </Notice>
              )}
              <div className="grid gap-4">
                <div>
                  <label className="label" htmlFor="amt">Amount</label>
                  <input id="amt" className="input font-display text-2xl" value={amountText} onChange={(e) => setAmountText(e.target.value)} inputMode="decimal" />
                  {amount == null && amountText && <p className="mt-1 text-xs text-terracotta">Enter a number, e.g. 10000, $10,000 or 2.5m</p>}
                </div>
                <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
                  <CurrencySelect label="From" value={from} onChange={setFrom} codes={codes} names={fx.names} />
                  <button className="chip mx-auto mb-1" aria-label="Swap currencies" onClick={() => { setFrom(to); setTo(from); }}>
                    <ArrowLeftRight className="h-4 w-4" />
                  </button>
                  <CurrencySelect label="To" value={to} onChange={(v) => { setTo(v); store.setPrefs({ currency: v }); }} codes={codes} names={fx.names} />
                </div>
                <CountryPicker label="Or pick a destination to use its currency" value={dest} onChange={pickDestination} allowClear />
                {destUnsupported && <Notice tone="warn">No reference rate is published for {destCur!.name} ({destCur!.code}). The converter cannot estimate it.</Notice>}
              </div>
              <div className="mt-6 rounded-2xl bg-gradient-to-br from-burnt to-terracotta p-6 text-white">
                <p className="text-sm text-white/80">{amount != null ? fmtMoney(amount, from) : '—'} =</p>
                <p className="mt-1 break-words font-display text-4xl font-semibold sm:text-5xl">{result != null ? fmtMoney(result, to) : '—'}</p>
                <p className="mt-2 text-sm text-white/85">{unit != null ? `1 ${from} = ${fmtNumber(unit, unit < 1 ? 6 : 4)} ${to}` : 'Rate unavailable for this pair'}</p>
              </div>
              <SourceLine className="mt-3" source={`Frankfurter API · reference date ${fmtDate(fx.date)}`} href="https://frankfurter.dev" updated={fx.fetchedAt} stale={fx.origin !== 'live'} />
              <button onClick={fx.refetch} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-burnt">
                <RefreshCw className="h-3.5 w-3.5" /> Refresh rates
              </button>
            </div>
            <div className="card p-6">
              <p className="eyebrow mb-3">{amount != null ? fmtMoney(amount, from) : `1 ${from}`} in popular currencies</p>
              <table className="w-full text-sm">
                <tbody>
                  {FEATURED.filter((c) => c !== from && fx.rates![c]).map((c) => (
                    <tr key={c} className="border-b border-line/70 last:border-0">
                      <td className="py-2.5">
                        <span className="font-semibold">{c}</span> <span className="text-muted">{fx.names[c]}</span>
                      </td>
                      <td className="py-2.5 text-right font-semibold">{fmtMoney(fx.convert(amount ?? 1, from, c), c)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-muted">{codes.length} currencies available. Rates are daily reference rates, not live trading prices.</p>
            </div>
          </div>
        )}
      </Container>
    </>
  );
}
