import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Info } from 'lucide-react';
import { Container, Loading, Empty, MoreLink, ScoreRing, Img } from '../components/ui';
import { FavButton } from '../components/cards';
import { useAllScores, useDataset } from '../hooks/useData';
import { GUIDES, countryCovers } from '../lib/guides';
import { getCountry } from '../lib/countries';
import { commonsImage } from '../lib/live';

export default function GuideDetail() {
  const { slug } = useParams();
  const g = GUIDES.find((x) => x.slug === slug);
  const { scores, data, passport, loading } = useAllScores();
  const lm = useDataset('landmarks');
  const covers = useMemo(() => countryCovers(lm.data?.landmarks ?? []), [lm.data]);
  const entries = useMemo(() => (g && !loading && lm.data ? g.build({ scores, data, passport, landmarks: lm.data.landmarks }) : null), [g, loading, lm.data, scores, data, passport]);

  if (!g)
    return (
      <Container className="py-20">
        <Empty title="Guide not found">
          <MoreLink to="/guides">All guides</MoreLink>
        </Empty>
      </Container>
    );

  return (
    <>
      <div className="border-b border-line bg-gradient-to-b from-sand to-cream">
        <Container className="py-10">
          <Link to="/guides" className="inline-flex items-center gap-1.5 text-sm text-earth-soft hover:text-burnt">
            <ArrowLeft className="h-4 w-4" /> All guides
          </Link>
          <h1 className="mt-4 text-3xl font-semibold sm:text-5xl">{g.title}</h1>
          <p className="mt-3 max-w-2xl text-lg text-earth-soft">{g.intro}</p>
          <p className="mt-4 flex max-w-3xl gap-2 rounded-xl border border-amber bg-amber-light/40 p-3 text-sm">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-burnt" />
            <span>
              <strong>How this list is built:</strong> {g.rule}
            </span>
          </p>
        </Container>
      </div>
      <Container className="py-8">
        {!entries ? (
          <Loading label="Building the guide from current data…" />
        ) : entries.length === 0 ? (
          <Empty title="No destinations currently meet this guide’s rule" />
        ) : (
          <ol className="space-y-4">
            {entries.map((e, i) => {
              const c = getCountry(e.iso2);
              if (!c) return null;
              return (
                <li key={e.iso2}>
                  <Link to={`/country/${c.slug}`} className="card group flex items-center gap-4 overflow-hidden p-3 pr-5 transition hover:border-terracotta">
                    <span className="w-10 shrink-0 text-center font-display text-2xl font-semibold text-amber">{i + 1}</span>
                    <Img src={commonsImage(covers.get(c.iso2), 320)} alt={c.name} className="hidden h-20 w-28 shrink-0 rounded-xl sm:block" />
                    <div className="min-w-0 flex-1">
                      <p className="text-lg font-semibold group-hover:text-burnt">
                        {c.flag} {c.name}
                      </p>
                      <p className="text-sm text-earth-soft">{e.reason}</p>
                    </div>
                    <ScoreRing score={scores.get(c.iso2)?.overall ?? null} size={48} stroke={5} />
                    <FavButton iso2={c.iso2} className="hidden sm:flex" />
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </Container>
    </>
  );
}
