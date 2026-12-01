import { Link } from 'react-router-dom';
import { Calculator } from 'lucide-react';
import { getCountry } from '../lib/countries';
import { useDataset } from '../hooks/useData';
import { useRates } from '../hooks/useRates';
import { useStore } from '../lib/storage';
import { priceLevel } from '../lib/scoring';
import { estimateBudget, type Style } from '../lib/budget';
import { fmtMoney, fmtNumber } from '../lib/format';
import { Notice, SourceLine, Stat } from './ui';

export function CostsPanel({ iso2 }: { iso2: string }) {
  const c = getCountry(iso2)!;
  const ind = useDataset('indicators');
  const fx = useRates();
  const { prefs } = useStore();
  const v = ind.data?.values[c.iso3] ?? {};
  const pl = ind.data ? priceLevel({ indicators: ind.data }, c.iso3) : null;
  const arr = v['ST.INT.ARVL'];
  const rec = v['ST.INT.RCPT.CD'];
  const perArrival = arr && rec && arr[1] === rec[1] ? rec[0] / arr[0] : null;
  const cur = fx.rates?.[prefs.currency] ? prefs.currency : 'USD';
  const usdTo = fx.rates?.[cur] ?? 1;
  const styles: Style[] = ['budget', 'midrange', 'luxury'];
  const local = c.currencies[0];
  const localRate = local && fx.rates?.[local.code];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Price level" value={pl ? `${Math.round(pl.value * 100)}% of US` : '—'} sub={pl ? `World Bank PPP, ${pl.year}` : 'No data'} />
        <Stat label="Inflation" value={v['FP.CPI.TOTL.ZG'] ? `${v['FP.CPI.TOTL.ZG'][0].toFixed(1)}%` : '—'} sub={v['FP.CPI.TOTL.ZG'] ? `Consumer prices, ${v['FP.CPI.TOTL.ZG'][1]}` : 'No data'} />
        <Stat label="GDP per capita" value={v['NY.GDP.PCAP.CD'] ? fmtMoney(v['NY.GDP.PCAP.CD'][0], 'USD', 0) : '—'} sub={v['NY.GDP.PCAP.CD'] ? `${v['NY.GDP.PCAP.CD'][1]}` : 'No data'} />
        <Stat label="Tourist spend per arrival" value={perArrival ? fmtMoney(perArrival, 'USD', 0) : '—'} sub={perArrival ? `Tourism receipts ÷ arrivals, ${arr![1]}` : 'Not published'} />
      </div>
      <div className="card p-5">
        <p className="eyebrow">Average tourist expenses (model estimate)</p>
        <h4 className="mt-1 text-lg font-semibold">Estimated daily cost per person in {c.name}</h4>
        {pl ? (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {styles.map((s) => {
                const r = estimateBudget({ priceLevel: pl.value, travellers: 2, days: 7, style: s, accommodation: s === 'budget' ? 'guesthouse' : s === 'luxury' ? 'resort' : 'hotel', budget: 0, usdToUser: usdTo });
                return (
                  <div key={s} className="rounded-xl border border-line p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted">{s === 'midrange' ? 'Mid-range' : s[0].toUpperCase() + s.slice(1)}</p>
                    <p className="mt-1 font-display text-2xl font-semibold">{fmtMoney(r.perPersonPerDay, cur)}</p>
                    <p className="text-xs text-muted">per person per day, sharing a room</p>
                  </div>
                );
              })}
            </div>
            <Notice className="mt-4">
              These are <strong>estimates</strong> from a published price-level model (reference costs × World Bank price level), not quoted market prices. Check current prices before booking.{' '}
              <Link to={`/budget?dest=${iso2}`} className="inline-flex items-center gap-1 font-semibold text-burnt hover:underline">
                <Calculator className="h-3.5 w-3.5" /> Plan a detailed budget
              </Link>
            </Notice>
          </>
        ) : (
          <Notice tone="stale" className="mt-3">The World Bank does not publish the price data needed to estimate costs for {c.name}.</Notice>
        )}
        {local && (
          <p className="mt-4 text-sm text-earth-soft">
            Local currency: <strong>{local.name} ({local.code}{local.symbol ? `, ${local.symbol}` : ''})</strong>
            {localRate ? ` · 1 USD = ${fmtNumber(localRate, localRate > 100 ? 0 : 2)} ${local.code} (${fx.date})` : fx.rates ? ' · No reference exchange rate available from Frankfurter.' : ''}
          </p>
        )}
        <SourceLine className="mt-2" source="World Bank Open Data (CC BY 4.0); Frankfurter exchange rates" href="https://data.worldbank.org" updated={ind.data?.fetchedAt} />
      </div>
    </div>
  );
}
