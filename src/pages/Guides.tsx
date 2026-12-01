import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { PageHeader, Container, Img } from '../components/ui';
import { useAllScores, useDataset } from '../hooks/useData';
import { GUIDES, countryCovers } from '../lib/guides';
import { commonsImage } from '../lib/live';
import { getCountry } from '../lib/countries';

export default function Guides() {
  const { scores, data, passport, loading } = useAllScores();
  const lm = useDataset('landmarks');
  const covers = useMemo(() => countryCovers(lm.data?.landmarks ?? []), [lm.data]);
  const built = useMemo(() => {
    if (loading || !lm.data) return null;
    const ctx = { scores, data, passport, landmarks: lm.data.landmarks };
    return new Map(GUIDES.map((g) => [g.slug, g.build(ctx)]));
  }, [loading, lm.data, scores, data, passport]);

  return (
    <>
      <PageHeader eyebrow="Travel guides" title="Curated travel guides" intro="Each guide applies a clear, published rule to the same open data used across the platform, so lists update automatically as the data changes." />
      <Container className="py-8">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {GUIDES.map((g, i) => {
            const entries = built?.get(g.slug) ?? [];
            const coverIso = entries.find((e) => covers.has(e.iso2))?.iso2;
            return (
              <motion.div key={g.slug} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (i % 3) * 0.05 }}>
                <Link to={`/guides/${g.slug}`} className="card group block h-full overflow-hidden transition hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
                  <div className="relative h-48 overflow-hidden">
                    <Img src={commonsImage(coverIso ? covers.get(coverIso) : null, 800)} alt={g.title} className="h-full w-full transition duration-500 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-earth/80 to-transparent" />
                    <h2 className="absolute bottom-4 left-5 right-5 text-2xl font-semibold text-white">{g.title}</h2>
                  </div>
                  <div className="p-5">
                    <p className="text-sm text-earth-soft">{g.intro}</p>
                    <p className="mt-3 text-sm">
                      {entries.slice(0, 5).map((e) => getCountry(e.iso2)?.flag).join(' ')}
                      {entries.length > 5 && <span className="ml-1 text-xs text-muted">+{entries.length - 5}</span>}
                    </p>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </Container>
    </>
  );
}
