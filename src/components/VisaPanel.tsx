import { ExternalLink, Stamp, CalendarClock, ShieldQuestion } from 'lucide-react';
import { getCountry } from '../lib/countries';
import { useDataset } from '../hooks/useData';
import { useStore, store } from '../lib/storage';
import { decodeRequirement, VISA_META, visaDataAgeWarning } from '../lib/visa';
import { officialLinks } from '../lib/officialPortals';
import { CountryPicker } from './CountryPicker';
import { Loading, Notice, SourceLine } from './ui';
import { fmtDate } from '../lib/format';

export function useVisa(passport: string, dest: string) {
  const visa = useDataset('visa');
  const info = visa.data?.passports[passport] ? decodeRequirement(visa.data.passports[passport][visa.data.destinations.indexOf(dest)]) : null;
  return { info, visa };
}

export function VisaDetail({ passport, dest }: { passport: string; dest: string }) {
  const { info, visa } = useVisa(passport, dest);
  const adv = useDataset('advisories');
  const d = getCountry(dest)!;
  const p = getCountry(passport);
  const links = officialLinks(dest, adv.data?.countries[dest]?.uk?.slug, adv.data?.countries[dest]?.ca?.url);
  if (visa.isLoading) return <Loading label="Loading visa data…" />;
  if (!visa.data) return <Notice tone="warn">Visa data could not be loaded.</Notice>;
  if (!visa.data.passports[passport]) return <Notice tone="stale">The visa dataset does not include {p?.name ?? passport} passports.</Notice>;
  const meta = info ? VISA_META[info.type] : null;
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-4 border-b border-line p-5" style={{ background: meta ? `${meta.color}18` : undefined }}>
        <span className="flex h-12 w-12 items-center justify-center rounded-xl text-white" style={{ background: meta?.color ?? '#A39B92' }}>
          <Stamp className="h-6 w-6" />
        </span>
        <div className="flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            {p?.flag} {p?.name} passport → {d.flag} {d.name}
          </p>
          <h4 className="text-xl font-semibold">{meta ? meta.label : 'Requirement not recorded'}</h4>
        </div>
        <div className="text-right text-sm">
          <p className="text-xs uppercase tracking-wider text-muted">Permitted stay</p>
          <p className="font-semibold">{info?.days ? `Up to ${info.days} days` : info?.type === 'own' ? 'Unlimited' : 'Set at entry or by visa'}</p>
        </div>
      </div>
      <div className="grid gap-5 p-5 md:grid-cols-2">
        <div>
          <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold">
            <ShieldQuestion className="h-4 w-4 text-burnt" /> Application process
          </p>
          <p className="text-sm text-earth-soft">{meta?.process ?? 'The dataset has no record for this combination. Contact the destination’s embassy.'}</p>
          <p className="mt-3 mb-1 text-sm font-semibold">Typical entry requirements</p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-earth-soft">
            <li>Passport valid for the whole stay; many countries require 6 months’ validity and blank pages.</li>
            <li>Proof of onward or return travel, accommodation and sufficient funds may be requested.</li>
            <li>Some destinations require a yellow fever vaccination certificate depending on your route.</li>
          </ul>
          <p className="mt-2 text-xs text-muted">These are general requirements, not destination-specific rules. Read the official pages for the exact conditions.</p>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">Official sources</p>
          <ul className="space-y-2">
            {links.map((l) => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noreferrer" className="flex items-start gap-2 rounded-xl border border-line p-3 text-sm hover:border-burnt">
                  <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-burnt" />
                  <span>
                    <span className="block font-semibold">{l.name}</span>
                    <span className="block text-xs text-muted">{l.kind === 'portal' ? 'Official immigration website (editorial link, not checked automatically)' : 'Official government travel advice'}</span>
                  </span>
                </a>
              </li>
            ))}
            {links.length === 0 && <li className="text-sm text-muted">No official link on record. Search for the destination’s embassy in your country.</li>}
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
            <CalendarClock className="h-3.5 w-3.5" /> Dataset last verified by its maintainer: {visa.data.datasetUpdated ? fmtDate(visa.data.datasetUpdated) : 'date unavailable'}
          </p>
        </div>
      </div>
      <div className="border-t border-line px-5 py-3">
        {visaDataAgeWarning(visa.data.datasetUpdated) && <Notice tone="warn" className="mb-2">{visaDataAgeWarning(visa.data.datasetUpdated)}</Notice>}
        <SourceLine source="Passport Index dataset (MIT licence)" href="https://github.com/ilyankou/passport-index-dataset" updated={visa.data.fetchedAt} />
        <p className="mt-1 text-xs text-terracotta">Visa rules change frequently. Always confirm with the destination’s official immigration authority before booking.</p>
      </div>
    </div>
  );
}

export function VisaPanel({ iso2 }: { iso2: string }) {
  const { prefs } = useStore();
  return (
    <div className="space-y-4">
      <div className="max-w-xs">
        <CountryPicker label="Your passport" value={prefs.passport} onChange={(v) => v && store.setPrefs({ passport: v })} />
      </div>
      <VisaDetail passport={prefs.passport} dest={iso2} />
    </div>
  );
}
