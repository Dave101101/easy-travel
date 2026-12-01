import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Loading, Container, Empty, MoreLink } from './components/ui';
import { ErrorBoundary } from './components/ErrorBoundary';

const Home = lazy(() => import('./pages/Home'));
const Countries = lazy(() => import('./pages/Countries'));
const CountryProfile = lazy(() => import('./pages/CountryProfile'));
const WorldMapPage = lazy(() => import('./pages/WorldMapPage'));
const Security = lazy(() => import('./pages/Security'));
const Visa = lazy(() => import('./pages/Visa'));
const Landmarks = lazy(() => import('./pages/Landmarks'));
const LandmarkDetail = lazy(() => import('./pages/LandmarkDetail'));
const News = lazy(() => import('./pages/News'));
const Currency = lazy(() => import('./pages/Currency'));
const Budget = lazy(() => import('./pages/Budget'));
const Compare = lazy(() => import('./pages/Compare'));
const Guides = lazy(() => import('./pages/Guides'));
const GuideDetail = lazy(() => import('./pages/GuideDetail'));
const ShouldITravel = lazy(() => import('./pages/ShouldITravel'));
const Saved = lazy(() => import('./pages/Saved'));
const About = lazy(() => import('./pages/About'));

function NotFound() {
  return (
    <Container className="py-20">
      <Empty title="Page not found" message="This page does not exist. Try searching for a destination instead.">
        <MoreLink to="/">Back to home</MoreLink>
      </Empty>
    </Container>
  );
}

export default function App() {
  return (
    <Layout>
      <ErrorBoundary>
        <Suspense fallback={<Loading label="Loading page…" className="py-32" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/countries" element={<Countries />} />
            <Route path="/country/:code" element={<CountryProfile />} />
            <Route path="/country/:code/:tab" element={<CountryProfile />} />
            <Route path="/map" element={<WorldMapPage />} />
            <Route path="/security" element={<Security />} />
            <Route path="/security/:code" element={<Security />} />
            <Route path="/visa" element={<Visa />} />
            <Route path="/landmarks" element={<Landmarks />} />
            <Route path="/landmark/:id" element={<LandmarkDetail />} />
            <Route path="/news" element={<News />} />
            <Route path="/currency" element={<Currency />} />
            <Route path="/budget" element={<Budget />} />
            <Route path="/compare" element={<Compare />} />
            <Route path="/guides" element={<Guides />} />
            <Route path="/guides/:slug" element={<GuideDetail />} />
            <Route path="/should-i-travel" element={<ShouldITravel />} />
            <Route path="/saved" element={<Saved />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </Layout>
  );
}
