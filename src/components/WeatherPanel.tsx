import { useQuery } from '@tanstack/react-query';
import { CloudRain, Droplets, Thermometer, Wind, AlertTriangle, CalendarCheck } from 'lucide-react';
import { getCountry } from '../lib/countries';
import { useDataset } from '../hooks/useData';
import { liveWeather, WEATHER_CODES } from '../lib/live';
import { bestMonths, climateSummary } from '../lib/climate';
import { MONTHS, cx, fmtDate } from '../lib/format';
import { ErrorState, Loading, Notice, SourceLine } from './ui';

export function ClimateChart({ iso2 }: { iso2: string }) {
  const climate = useDataset('climate');
  const cl = climate.data?.countries[iso2];
  if (climate.isLoading) return <Loading label="Loading climate normals…" />;
  if (!cl) return <Notice tone="stale">Climate normals are not available for this destination.</Notice>;
  const best = bestMonths(cl.months);
  const maxT = Math.max(...cl.months.map((m) => m.tmax), 35);
  const minT = Math.min(...cl.months.map((m) => m.tmin), 0);
  const maxP = Math.max(...cl.months.map((m) => m.precip), 50);
  const y = (t: number) => 150 - ((t - minT) / (maxT - minT)) * 130;
  return (
    <div className="card p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Climate & seasons</p>
          <h4 className="text-lg font-semibold">{cl.place}</h4>
          <p className="mt-1 max-w-2xl text-sm text-earth-soft">{climateSummary(cl.months)}</p>
        </div>
        <div className="rounded-xl bg-amber-light/50 px-4 py-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-earth-soft">
            <CalendarCheck className="h-4 w-4 text-burnt" /> Best time to visit
          </p>
          <p className="font-display text-lg font-semibold">{best.label}</p>
        </div>
      </div>
      <svg viewBox="0 0 600 190" className="w-full" role="img" aria-label="Monthly temperature and rainfall chart">
        {cl.months.map((m, i) => {
          const x = 25 + i * 48;
          const h = (m.precip / maxP) * 100;
          return (
            <g key={i}>
              <rect x={x} y={160 - h} width={30} height={h} rx={4} fill={best.indices.includes(i) ? '#F2B66D' : '#E6DACE'} />
              <text x={x + 15} y={178} textAnchor="middle" fontSize="11" fill="#8A776B">{MONTHS[i]}</text>
              <text x={x + 15} y={156 - h} textAnchor="middle" fontSize="9" fill="#8A776B">{m.precip}</text>
            </g>
          );
        })}
        <polyline fill="none" stroke="#C65D32" strokeWidth="2.5" points={cl.months.map((m, i) => `${40 + i * 48},${y(m.tmax)}`).join(' ')} />
        <polyline fill="none" stroke="#4A3025" strokeWidth="2" strokeDasharray="4 3" points={cl.months.map((m, i) => `${40 + i * 48},${y(m.tmin)}`).join(' ')} />
        {cl.months.map((m, i) => (
          <text key={i} x={40 + i * 48} y={y(m.tmax) - 6} textAnchor="middle" fontSize="10" fontWeight="600" fill="#C65D32">{Math.round(m.tmax)}°</text>
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-5 bg-burnt" /> Avg daily high (°C)</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-5 border-t-2 border-dashed border-earth" /> Avg daily low</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-line" /> Rainfall (mm/month)</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-amber" /> Favourable months</span>
      </div>
      <SourceLine className="mt-3" source={`Open-Meteo historical API (ERA5 reanalysis, ${climate.data!.period}), CC BY 4.0`} href="https://open-meteo.com" updated={climate.data?.fetchedAt} />
      <p className="mt-1 text-xs text-muted">“Best time” rule: mean temperature 18–27 °C and lower rainfall, measured at the capital. Conditions vary across large countries.</p>
    </div>
  );
}

export function WeatherPanel({ iso2 }: { iso2: string }) {
  const c = getCountry(iso2)!;
  const extra = useDataset('countries-extra');
  const hazards = useDataset('hazards');
  const e = extra.data?.countries[iso2];
  const lat = e?.capitalLat ?? c.latlng[0];
  const lon = e?.capitalLon ?? c.latlng[1];
  const place = e?.capitalLat != null ? c.capital : `${c.name} (centre)`;
  const wx = useQuery({ queryKey: ['wx', lat, lon], queryFn: () => liveWeather(lat, lon), enabled: !extra.isLoading, staleTime: 30 * 60_000 });
  const hz = (hazards.data?.events ?? []).filter((h) => h.iso3.includes(c.iso3) && h.alert !== 'Green');
  const extremes = (wx.data?.data.daily ?? []).filter((d) => d.tmax >= 40 || d.precip >= 50 || [95, 96, 99, 65, 75, 82].includes(d.code));

  return (
    <div className="space-y-5">
      <div className="card p-5">
        <p className="eyebrow">Current weather</p>
        {wx.isLoading || extra.isLoading ? (
          <Loading label="Fetching the forecast…" />
        ) : wx.isError ? (
          <ErrorState title="Live weather is unavailable" message={(wx.error as Error).message} onRetry={() => wx.refetch()} />
        ) : wx.data ? (
          <>
            <div className="mt-2 flex flex-wrap items-end gap-6">
              <div>
                <h4 className="text-lg font-semibold">{place}</h4>
                <p className="font-display text-5xl font-semibold">{Math.round(wx.data.data.current.temperature)}°C</p>
                <p className="text-earth-soft">{WEATHER_CODES[wx.data.data.current.code] ?? 'Unknown conditions'}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <span className="flex items-center gap-1.5"><Thermometer className="h-4 w-4 text-burnt" /> Feels {Math.round(wx.data.data.current.apparent)}°</span>
                <span className="flex items-center gap-1.5"><Droplets className="h-4 w-4 text-burnt" /> {wx.data.data.current.humidity}% humidity</span>
                <span className="flex items-center gap-1.5"><CloudRain className="h-4 w-4 text-burnt" /> {wx.data.data.current.precipitation} mm now</span>
                <span className="flex items-center gap-1.5"><Wind className="h-4 w-4 text-burnt" /> {Math.round(wx.data.data.current.wind)} km/h</span>
              </div>
            </div>
            <div className="scrollbar-none mt-5 flex gap-2 overflow-x-auto">
              {wx.data.data.daily.map((d) => (
                <div key={d.date} className={cx('min-w-[92px] rounded-xl border p-3 text-center text-sm', extremes.includes(d) ? 'border-terracotta bg-[#fbe6dc]' : 'border-line')}>
                  <p className="text-xs font-semibold text-muted">{new Date(d.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}</p>
                  <p className="mt-1 text-[11px] text-earth-soft">{WEATHER_CODES[d.code] ?? ''}</p>
                  <p className="mt-1 font-semibold">
                    {Math.round(d.tmax)}° <span className="font-normal text-muted">{Math.round(d.tmin)}°</span>
                  </p>
                  <p className="text-xs text-muted">{d.precip} mm{d.precipProb != null ? ` · ${d.precipProb}%` : ''}</p>
                </div>
              ))}
            </div>
            <SourceLine className="mt-3" source="Open-Meteo forecast API (CC BY 4.0)" href="https://open-meteo.com" updated={wx.data.fetchedAt} stale={wx.data.stale} />
          </>
        ) : null}
      </div>

      <div className="card p-5">
        <p className="eyebrow">Weather & hazard warnings</p>
        {hz.length === 0 && extremes.length === 0 ? (
          <p className="mt-2 text-sm text-earth-soft">No orange or red GDACS hazard alerts in the past 30 days, and no extreme values in the 7-day forecast for {place}.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {hz.map((h) => (
              <li key={h.id} className="flex gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: h.alert === 'Red' ? '#B8322A' : '#E07B2E' }} />
                <span>
                  <strong>{h.alert} alert:</strong> <a href={h.url} target="_blank" rel="noreferrer" className="hover:text-burnt">{h.name}</a> <span className="text-muted">({fmtDate(h.from)})</span>
                </span>
              </li>
            ))}
            {extremes.map((d) => (
              <li key={d.date} className="flex gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sec-orange" />
                <span>
                  Forecast for {fmtDate(d.date)}: {WEATHER_CODES[d.code]}, high {Math.round(d.tmax)} °C, {d.precip} mm of rain. (Computed from the forecast, not an official warning.)
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted">Official national weather warnings are not available from one free global source. Check the national meteorological service before and during travel.</p>
      </div>

      <ClimateChart iso2={iso2} />
    </div>
  );
}
