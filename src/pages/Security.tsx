import { useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader, Container, Notice, SourceLine } from '../components/ui';
import { CountryPicker } from '../components/CountryPicker';
import { WorldMap } from '../components/maps';
import { SecurityPanel, Legend } from '../components/SecurityPanel';
import { useDataset } from '../hooks/useData';
import { getCountry } from '../lib/countries';
import { assessCountry, CLASS_META } from '../lib/security';
import type { AdvisoryRecord } from '../lib/sources/advisories';

const QUICK = ['NG', 'MX', 'CO', 'KE', 'EG', 'IN', 'PH', 'ZA', 'TH', 'BR'];

export default function Security() {
  const { code } = useParams();
  const nav = useNavigate();
  const c = getCountry(code);
  const adv = useDataset('advisories');

  const classes = useMemo(() => {
    const m = new Map<string, ReturnType<typeof assessCountry>>();
    for (const [iso, a] of Object.entries(adv.data?.countries ?? {})) m.set(iso, assessCountry([a.uk, a.us, a.ca].filter(Boolean) as AdvisoryRecord[]));
    return m;
  }, [adv.data]);

  const colorFor = useCallback((iso: string | null) => CLASS_META[(iso && classes.get(iso)?.cls) || 'grey'].color, [classes]);
  const tooltipFor = useCallback(
    (iso: string | null, name: string) => {
      const r = iso ? classes.get(iso) : null;
      return `<strong>${getCountry(iso)?.name ?? name}</strong><br/>${r ? CLASS_META[r.cls].label : 'Insufficient data'}${r?.score != null ? ` · ${r.score}/100` : ''}`;
    },
    [classes],
  );

  return (
    <>
      <PageHeader
        eyebrow="Security intelligence"
        title="Country & regional security"
        intro="Security ratings derived only from official UK, US and Canadian government travel advisories, mapped down to states and provinces. Missing information is shown as grey and never treated as evidence of safety."
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <CountryPicker className="sm:w-80" label="Choose a country" value={c?.iso2 ?? null} onChange={(v) => v && nav(`/security/${v.toLowerCase()}`)} />
          <div className="flex flex-wrap gap-2">
            {QUICK.map((q) => {
              const qc = getCountry(q)!;
              return (
                <button key={q} onClick={() => nav(`/security/${q.toLowerCase()}`)} className={c?.iso2 === q ? 'chip-active' : 'chip'}>
                  {qc.flag} {qc.name}
                </button>
              );
            })}
          </div>
        </div>
      </PageHeader>
      <Container className="py-8">
        {!c && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-semibold">Global advisory map</h2>
              <Legend />
            </div>
            {adv.isError && <Notice tone="warn">Advisory data could not be loaded. All countries are shown as insufficient data.</Notice>}
            <WorldMap colorFor={colorFor} tooltipFor={tooltipFor} onSelect={(iso) => nav(`/security/${iso.toLowerCase()}`)} height="h-[520px]" />
            <SourceLine source="UK FCDO, US Department of State, Government of Canada" href="https://www.gov.uk/foreign-travel-advice" updated={adv.data?.fetchedAt} />
            <Notice>Click a country to open its regional security map, with a profile for every state or province.</Notice>
          </div>
        )}
        {c && <SecurityPanel key={c.iso2} iso2={c.iso2} />}
      </Container>
    </>
  );
}
