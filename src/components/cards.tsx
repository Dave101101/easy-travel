import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bookmark, Heart, MapPin, Landmark as LandmarkIcon, Newspaper } from 'lucide-react';
import { getCountry } from '../lib/countries';
import type { Article, Landmark } from '../lib/types';
import type { DestinationScore } from '../lib/scoring';
import { commonsImage } from '../lib/live';
import { store, useStore } from '../lib/storage';
import { cx, timeAgo } from '../lib/format';
import { Img, ScoreRing } from './ui';
import { LANDMARK_CATEGORY_BY_ID, NEWS_CATEGORIES } from '../lib/catalog';
import { CLASS_META, type SecurityClass } from '../lib/security';

export function FavButton({ iso2, className }: { iso2: string; className?: string }) {
  const { favouriteCountries } = useStore();
  const on = favouriteCountries.includes(iso2);
  const name = getCountry(iso2)?.name;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        store.toggleCountry(iso2);
      }}
      className={cx('flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow backdrop-blur transition hover:scale-105', className)}
    >
      <Heart className={cx('h-4 w-4', on ? 'fill-burnt text-burnt' : 'text-earth')} />
    </button>
  );
}

export function SaveButton({ iso2 }: { iso2: string }) {
  const { savedDestinations } = useStore();
  const on = savedDestinations.some((d) => d.iso2 === iso2);
  return (
    <button type="button" aria-pressed={on} onClick={() => store.toggleSaved(iso2)} className={on ? 'btn-primary' : 'btn-ghost'}>
      <Bookmark className={cx('h-4 w-4', on && 'fill-white')} />
      {on ? 'Saved to trip list' : 'Save destination'}
    </button>
  );
}

export function LandmarkFav({ id, name, className }: { id: string; name: string; className?: string }) {
  const { favouriteLandmarks } = useStore();
  const on = favouriteLandmarks.includes(id);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        store.toggleLandmark(id);
      }}
      className={cx('flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow backdrop-blur transition hover:scale-105', className)}
    >
      <Heart className={cx('h-4 w-4', on ? 'fill-burnt text-burnt' : 'text-earth')} />
    </button>
  );
}

export function CountryCard({ iso2, image, score, subtitle, badge, index = 0 }: { iso2: string; image?: string | null; score?: DestinationScore | null; subtitle?: string; badge?: string; index?: number }) {
  const c = getCountry(iso2);
  if (!c) return null;
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.4, delay: Math.min(index, 8) * 0.04 }}>
      <Link to={`/country/${c.slug}`} className="group card block overflow-hidden transition hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
        <div className="relative h-44 overflow-hidden">
          <Img src={commonsImage(image, 640)} alt={`${c.name}`} className="h-full w-full transition duration-500 group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-earth/70 via-earth/10 to-transparent" />
          <FavButton iso2={iso2} className="absolute right-3 top-3" />
          {badge && <span className="absolute left-3 top-3 rounded-full bg-amber px-2.5 py-1 text-xs font-semibold text-earth">{badge}</span>}
          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
            <div>
              <div className="text-2xl leading-none">{c.flag}</div>
              <h3 className="mt-1 text-xl font-semibold">{c.name}</h3>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="truncate text-sm text-earth-soft">{subtitle ?? `${c.subregion || c.continent}`}</p>
            <p className="text-xs text-muted">{c.capital ? `Capital: ${c.capital}` : c.continent}</p>
          </div>
          {score !== undefined && <ScoreRing score={score?.overall ?? null} size={46} stroke={5} />}
        </div>
      </Link>
    </motion.div>
  );
}

export function LandmarkCard({ l, index = 0, compact }: { l: Landmark; index?: number; compact?: boolean }) {
  const c = getCountry(l.country);
  const cat = LANDMARK_CATEGORY_BY_ID.get(l.category);
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.4, delay: Math.min(index, 8) * 0.04 }}>
      <Link to={`/landmark/${l.id}`} className="group card block overflow-hidden transition hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
        <div className={cx('relative overflow-hidden', compact ? 'h-36' : 'h-48')}>
          <Img src={commonsImage(l.image, 640)} alt={l.name} className="h-full w-full transition duration-500 group-hover:scale-105" />
          <LandmarkFav id={l.id} name={l.name} className="absolute right-3 top-3" />
          {l.heritage && <span className="absolute left-3 top-3 rounded-full bg-earth/85 px-2.5 py-1 text-[11px] font-semibold text-amber">UNESCO World Heritage</span>}
        </div>
        <div className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-burnt">{cat?.label ?? 'Landmark'}</p>
          <h3 className="mt-1 line-clamp-1 text-lg font-semibold">{l.name}</h3>
          <p className="mt-1 flex items-center gap-1 text-sm text-earth-soft">
            <MapPin className="h-3.5 w-3.5" /> {c ? `${c.flag} ${c.name}` : l.country}
          </p>
          {!compact && l.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{l.description}</p>}
        </div>
      </Link>
    </motion.div>
  );
}

export function NewsItem({ a, showCountry = true }: { a: Article; showCountry?: boolean }) {
  const c = a.country ? getCountry(a.country) : null;
  const cats = a.categories.map((id) => NEWS_CATEGORIES.find((n) => n.id === id)?.label).filter(Boolean);
  return (
    <article className="flex gap-4 border-b border-line py-4 last:border-0">
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span className="font-semibold text-earth-soft">{a.publisher}</span>
          <span>·</span>
          <time dateTime={a.date}>{timeAgo(a.date)}</time>
          {showCountry && c && (
            <>
              <span>·</span>
              <span>
                {c.flag} {c.name}
              </span>
            </>
          )}
          {cats.slice(0, 2).map((l) => (
            <span key={l} className="rounded-full bg-sand px-2 py-0.5 text-[11px]">
              {l}
            </span>
          ))}
        </div>
        <h3 className="font-sans text-base font-semibold leading-snug">
          <a href={a.url} target="_blank" rel="noreferrer" className="hover:text-burnt">
            {a.title}
          </a>
        </h3>
        {a.summary && <p className="mt-1 line-clamp-2 text-sm text-earth-soft">{a.summary}</p>}
        <a href={a.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-semibold text-burnt hover:underline">
          Read original article ↗
        </a>
      </div>
      {a.image && <Img src={a.image} alt="" className="hidden h-20 w-28 shrink-0 rounded-lg sm:block" />}
    </article>
  );
}

export function SecurityPill({ cls, partial, className }: { cls: SecurityClass; partial?: boolean; className?: string }) {
  const m = CLASS_META[cls];
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', className)} style={{ background: m.color, color: m.text }}>
      {m.label}
      {partial && ' (parts)'}
    </span>
  );
}

export const icons = { LandmarkIcon, Newspaper };
