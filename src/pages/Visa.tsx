import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { PageHeader, Container, Loading, ErrorState, ScoreRing, Tabs, SourceLine, Empty, Notice } from '../components/ui';
import { CountryPicker } from '../components/CountryPicker';
import { VisaDetail } from '../components/VisaPanel';
import { useDataset } from '../hooks/useData';
import { useStore, store } from '../lib/storage';
import { getCountry } from '../lib/countries';
import { decodeRequirement, passportAccessScore, VISA_GROUPS, VISA_META, visaDataAgeWarning, type VisaInfo } from '../lib/visa';
import { normalizeName } from '../lib/names';
import { fmtDate } from '../lib/format';

export default function Visa() {
  const { prefs } = useStore();
  const visa = useDataset('visa');
  const [group, setGroup] = useState<string>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const passport = prefs.passport;
  const p = getCountry(passport);

  const rows = useMemo(() => {
    const v = visa.data;
    if (!v?.passports[passport]) return [];
    return v.destinations
      .map((d, i) => ({ c: getCountry(d), info: decodeRequirement(v.passports[passport][i]) }))
      .filter((x): x is { c: NonNullable<ReturnType<typeof getCountry>>; info: VisaInfo } => !!x.c && !!x.info && x.info.type !== 'own');
  }, [visa.data, passport]);

  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const r of rows) m[VISA_META[r.info.type].group] = (m[VISA_META[r.info.type].group] ?? 0) + 1;
    return m;
  }, [rows]);

  const score = visa.data?.passports[passport] ? passportAccessScore(visa.data.passports[passport]) : null;
  const n = normalizeName(q);
  const filtered = rows
    .filter((r) => (group === 'all' || VISA_META[r.info.type].group === group) && (!n || normalizeName(r.c.name).includes(n)))
    .sort((a, b) => VISA_META[b.info.type].access - VISA_META[a.info.type].access || a.c.name.localeCompare(b.c.name));

  return (
    <>
      <PageHeader eyebrow="Visa explorer" title="Where can your passport take you?" intro="Entry requirements for every destination, grouped by visa type, with permitted stay, application process and official links.">
        <div className="max-w-sm">
          <CountryPicker label="Passport nationality" value={passport} onChange={(v) => v && store.setPrefs({ passport: v })} />
        </div>
      </PageHeader>
      <Container className="py-8">
        {visa.isLoading ? (
          <Loading label="Loading visa dataset…" />
        ) : visa.isError ? (
          <ErrorState title="Visa data unavailable" message={(visa.error as Error).message} onRetry={() => visa.refetch()} />
        ) : !rows.length ? (
          <Empty title={`No visa data for ${p?.name ?? passport} passports`} message="The open dataset does not cover this nationality." />
        ) : (
          <>
            {visaDataAgeWarning(visa.data?.datasetUpdated) && <Notice tone="warn" className="mb-5">{visaDataAgeWarning(visa.data?.datasetUpdated)}</Notice>}
            <div className="mb-6 grid gap-4 lg:grid-cols-[320px_1fr]">
              <div className="card flex items-center gap-4 p-5">
                <ScoreRing score={score} size={92} stroke={9} />
                <div>
                  <p className="eyebrow">Visa accessibility score</p>
                  <p className="font-display text-xl font-semibold">
                    {p?.flag} {p?.name}
                  </p>
                  <p className="mt-1 text-xs text-muted">Average ease of entry across {rows.length} destinations (visa-free 100, on arrival 85, ETA 75, e-visa 65, embassy 25, no admission 0).</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {VISA_GROUPS.map((g) => {
                  const color = Object.values(VISA_META).find((m) => m.group === g)?.color;
                  return (
                    <button key={g} onClick={() => setGroup(group === g ? 'all' : g)} className={`card p-4 text-left transition hover:-translate-y-0.5 ${group === g ? 'ring-2 ring-burnt' : ''}`}>
                      <span className="mb-2 block h-1.5 w-10 rounded-full" style={{ background: color }} />
                      <span className="font-display text-3xl font-semibold">{counts[g] ?? 0}</span>
                      <span className="block text-sm text-earth-soft">{g}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Tabs tabs={[{ id: 'all', label: `All (${rows.length})` }, ...VISA_GROUPS.map((g) => ({ id: g, label: `${g} (${counts[g] ?? 0})` }))]} value={group} onChange={setGroup} />
              <div className="relative sm:w-64">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input className="input pl-10" placeholder="Find a destination" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a destination" />
              </div>
            </div>
            {group === 'Conditional entry' && <Notice className="mb-4">Conditional entry covers electronic travel authorisations (visa-exempt but pre-approval required) and destinations recorded as not admitting this passport.</Notice>}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((r) => {
                const m = VISA_META[r.info.type];
                return (
                  <button key={r.c.iso2} onClick={() => setOpen(r.c.iso2)} className="card flex items-center gap-3 p-4 text-left transition hover:-translate-y-0.5 hover:border-terracotta">
                    <span className="text-3xl">{r.c.flag}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{r.c.name}</span>
                      <span className="block text-xs text-muted">{r.info.days ? `Stay up to ${r.info.days} days` : r.c.continent}</span>
                    </span>
                    <span className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white" style={{ background: m.color }}>
                      {m.label}
                    </span>
                  </button>
                );
              })}
            </div>
            {filtered.length === 0 && <Empty title="No destinations match" />}
            <SourceLine className="mt-6" source="Passport Index dataset by Ilya Ilyankou (MIT)" href="https://github.com/ilyankou/passport-index-dataset" updated={visa.data?.fetchedAt} />
            <p className="mt-1 text-xs text-muted">Dataset last updated by its maintainer: {visa.data?.datasetUpdated ? fmtDate(visa.data.datasetUpdated) : 'date unavailable'}. Requirements can change at short notice; always confirm with official sources.</p>
          </>
        )}
      </Container>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[1600] flex items-end justify-center bg-earth/50 p-0 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)} role="dialog" aria-modal="true">
            <motion.div initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }} className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-cream p-4 sm:rounded-3xl sm:p-6" onClick={(e) => e.stopPropagation()}>
              <button className="chip absolute right-4 top-4 z-10" onClick={() => setOpen(null)} aria-label="Close">
                <X className="h-4 w-4" />
              </button>
              <div className="pt-10 sm:pt-6">
                <VisaDetail passport={passport} dest={open} />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
