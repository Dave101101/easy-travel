import { useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import type { DestinationScore } from '../lib/scoring';
import { CATEGORY_DEFS, scoreColor } from '../lib/scoring';
import { Bar, ScoreRing, SourceLine, Badge } from './ui';
import { cx, fmtDate } from '../lib/format';
import { Link } from 'react-router-dom';

const CONF_COLOR = { High: '#3F8F4F', Medium: '#C9A227', Low: '#E07B2E', Insufficient: '#A39B92' } as const;

export function IntelligencePanel({ score, compact }: { score: DestinationScore; compact?: boolean }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="space-y-5">
      <div className="card flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <ScoreRing score={score.overall} size={112} stroke={10} />
        <div className="flex-1">
          <p className="eyebrow">Destination Intelligence score</p>
          <h3 className="mt-1 text-2xl font-semibold">{score.overall == null ? 'Not enough data to rate' : `${score.overall} / 100`}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <Badge color={CONF_COLOR[score.confidenceLabel]}>{score.confidenceLabel} confidence</Badge>
            <span className="text-muted">{Math.round(score.confidence * 100)}% of expected inputs available</span>
          </div>
          <p className="mt-3 flex gap-2 text-sm text-earth-soft">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-burnt" />
            <span>
              A transparent weighted calculation on published data (not generative AI). It summarises indicators; it does not guarantee safety or quality.{' '}
              <Link to="/about#scoring" className="font-semibold text-burnt hover:underline">
                How it works
              </Link>
            </span>
          </p>
        </div>
      </div>

      <div className={cx('grid gap-3', compact ? 'sm:grid-cols-2' : 'md:grid-cols-2')}>
        {score.categories.map((c) => {
          const def = CATEGORY_DEFS.find((d) => d.id === c.id)!;
          const isOpen = open === c.id;
          return (
            <div key={c.id} className="card p-4">
              <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen(isOpen ? null : c.id)} aria-expanded={isOpen}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-lg font-semibold text-white" style={{ background: scoreColor(c.score) }}>
                  {c.score ?? '–'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{c.label}</span>
                    <span className="text-xs text-muted">weight {c.weight}%</span>
                  </span>
                  <Bar value={c.score} className="mt-2" />
                </span>
                <ChevronDown className={cx('h-4 w-4 shrink-0 text-muted transition', isOpen && 'rotate-180')} />
              </button>
              <p className="mt-3 text-sm text-earth-soft">{c.explanation}</p>
              {isOpen && (
                <div className="mt-3 border-t border-line pt-3 text-sm">
                  <p className="mb-2 text-xs text-muted">{def.description}</p>
                  <table className="w-full text-left text-xs">
                    <thead className="text-muted">
                      <tr>
                        <th className="py-1 font-semibold">Input</th>
                        <th className="py-1 font-semibold">Value</th>
                        <th className="py-1 text-right font-semibold">Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {c.inputs.map((i) => (
                        <tr key={i.key} className="border-t border-line/70 align-top">
                          <td className="py-1.5 pr-2">
                            {i.label}
                            <div className="text-muted">
                              {i.source}
                              {i.year ? ` · ${i.year}` : ''}
                            </div>
                          </td>
                          <td className="py-1.5 pr-2">{i.raw}</td>
                          <td className="py-1.5 text-right font-semibold">{i.score}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {c.missing.length > 0 && <p className="mt-2 text-xs text-terracotta">Missing data: {c.missing.join(', ')}. The category is scored only from available inputs and its confidence is reduced.</p>}
                  <p className="mt-2 text-xs text-muted">Category confidence: {Math.round(c.confidence * 100)}%</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <SourceLine source="World Bank Open Data, official advisories, GDACS, Passport Index dataset, Wikidata" updated={score.updated.sort()[0] ?? null} />
      {score.updated.length > 0 && <p className="text-xs text-muted">Datasets refreshed: {score.updated.map((d) => fmtDate(d)).join(' · ')}</p>}
    </div>
  );
}
