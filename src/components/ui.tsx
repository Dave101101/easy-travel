import { type ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Info, Inbox, Loader2, RefreshCw, WifiOff, ExternalLink, ImageOff } from 'lucide-react';
import { cx, fmtDate, timeAgo } from '../lib/format';
import { scoreColor } from '../lib/scoring';

export function Section({ eyebrow, title, subtitle, action, children, className }: { eyebrow?: string; title: ReactNode; subtitle?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('py-10 sm:py-14', className)}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
          <h2 className="text-2xl font-semibold leading-tight sm:text-3xl">{title}</h2>
          {subtitle && <p className="mt-2 text-earth-soft">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8', className)}>{children}</div>;
}

export function PageHeader({ eyebrow, title, intro, children }: { eyebrow?: string; title: ReactNode; intro?: ReactNode; children?: ReactNode }) {
  return (
    <div className="border-b border-line bg-gradient-to-b from-sand to-cream">
      <Container className="py-10 sm:py-14">
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h1 className="text-3xl font-semibold leading-tight sm:text-5xl">{title}</h1>
        {intro && <div className="mt-3 max-w-3xl text-base text-earth-soft sm:text-lg">{intro}</div>}
        {children && <div className="mt-6">{children}</div>}
      </Container>
    </div>
  );
}

export function MoreLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1.5 text-sm font-semibold text-burnt hover:gap-2.5 transition-all">
      {children} <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

export function Loading({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cx('flex items-center justify-center gap-3 py-10 text-muted', className)}>
      <Loader2 className="h-5 w-5 animate-spin text-burnt" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-xl bg-sand', className)} />;
}

export function CardGridSkeleton({ n = 4, h = 'h-64' }: { n?: number; h?: string }) {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: n }, (_, i) => (
        <Skeleton key={i} className={h} />
      ))}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }: { title?: string; message?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card flex flex-col items-center gap-3 p-8 text-center">
      <WifiOff className="h-8 w-8 text-terracotta" />
      <p className="font-semibold">{title}</p>
      {message && <p className="max-w-md text-sm text-earth-soft">{message}</p>}
      {onRetry && (
        <button onClick={onRetry} className="btn-ghost mt-2">
          <RefreshCw className="h-4 w-4" /> Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ title, message, children }: { title: string; message?: ReactNode; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 p-8 text-center">
      <Inbox className="h-8 w-8 text-muted" />
      <p className="font-semibold">{title}</p>
      {message && <div className="max-w-md text-sm text-earth-soft">{message}</div>}
      {children}
    </div>
  );
}

export function Notice({ tone = 'info', children, className }: { tone?: 'info' | 'warn' | 'stale'; children: ReactNode; className?: string }) {
  const styles = {
    info: 'bg-amber-light/40 border-amber text-earth',
    warn: 'bg-[#fbe6dc] border-terracotta text-earth',
    stale: 'bg-sand border-line text-earth-soft',
  }[tone];
  const Icon = tone === 'warn' ? AlertTriangle : tone === 'stale' ? WifiOff : Info;
  return (
    <div className={cx('flex gap-3 rounded-xl border px-4 py-3 text-sm', styles, className)}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

/** "Last updated" line with source. Shows a stale notice when cached data is shown after a failed refresh. */
export function SourceLine({ source, href, updated, stale, className }: { source: ReactNode; href?: string; updated?: string | null; stale?: boolean; className?: string }) {
  return (
    <p className={cx('text-xs text-muted', className)}>
      Source:{' '}
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className="underline decoration-line hover:text-burnt">
          {source}
        </a>
      ) : (
        source
      )}
      {updated !== undefined && (
        <>
          {' · '}Last updated <time dateTime={updated ?? undefined} title={fmtDate(updated, true)}>{timeAgo(updated)}</time>
        </>
      )}
      {stale && <span className="ml-1 font-semibold text-terracotta">· Live update unavailable, showing last saved data</span>}
    </p>
  );
}

export function ScoreRing({ score, size = 64, stroke = 6, label }: { score: number | null | undefined; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = score == null ? 0 : score / 100;
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} aria-label={label ?? (score == null ? 'No score' : `Score ${score} out of 100`)}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#efe5d8" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={scoreColor(score)} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} style={{ transition: 'stroke-dashoffset 0.8s ease' }} />
      </svg>
      <span className="absolute font-display font-semibold" style={{ fontSize: size * 0.3 }}>
        {score == null ? '–' : score}
      </span>
    </div>
  );
}

export function Bar({ value, color, className }: { value: number | null; color?: string; className?: string }) {
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-sand', className)}>
      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${value ?? 0}%`, background: color ?? scoreColor(value) }} />
    </div>
  );
}

export function Badge({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', !color && 'bg-sand text-earth-soft', className)} style={color ? { background: color, color: '#fff' } : undefined}>
      {children}
    </span>
  );
}

export function Stat({ label, value, sub, icon }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
        {icon}
        {label}
      </div>
      <div className="mt-1.5 font-display text-xl font-semibold">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function ExtLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cx('inline-flex items-center gap-1 text-burnt hover:underline', className)}>
      {children}
      <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}

/** Image with lazy loading and a neutral placeholder on failure (never a substitute photo) */
export function Img({ src, alt, className, quiet }: { src: string | null | undefined; alt: string; className?: string; quiet?: boolean }) {
  const [failed, setFailed] = useState(false);
  if ((!src || failed) && quiet) return null;
  if (!src || failed)
    return (
      <div className={cx('flex items-center justify-center bg-gradient-to-br from-sand to-amber-light/60 text-muted', className)} role="img" aria-label={`${alt} (no image available)`}>
        <ImageOff className="h-6 w-6 opacity-60" />
      </div>
    );
  return <img src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={cx('object-cover', className)} />;
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cx('scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0', className)}>
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)} className={cx('shrink-0', value === t.id ? 'chip-active' : 'chip')}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
