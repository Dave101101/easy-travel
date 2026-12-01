// Leaflet + OpenStreetMap maps. Leaflet is used directly (BSD-2) rather than through a wrapper.
// If OSM tiles fail to load, the vector layers (countries/regions) still render on a plain background.
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { feature } from 'topojson-client';
import { byNumeric } from '../lib/countries';
import { cx } from '../lib/format';
import { Loading, Notice } from './ui';

const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

export function useLeaflet(opts: { center?: [number, number]; zoom?: number; minZoom?: number; worldCopyJump?: boolean } = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const [tilesFailed, setTilesFailed] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const m = L.map(ref.current, {
      center: opts.center ?? [20, 10],
      zoom: opts.zoom ?? 2,
      minZoom: opts.minZoom ?? 1,
      maxZoom: 18,
      worldCopyJump: opts.worldCopyJump ?? false,
      scrollWheelZoom: false,
      zoomControl: true,
    });
    let errors = 0;
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: OSM_ATTR, maxZoom: 19 });
    tiles.on('tileerror', () => {
      errors++;
      if (errors > 6) setTilesFailed(true);
    });
    tiles.addTo(m);
    // enable wheel zoom only after the user interacts with the map (avoids scroll traps on mobile/desktop)
    m.once('focus click', () => m.scrollWheelZoom.enable());
    setMap(m);
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      m.remove();
      setMap(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { ref, map, tilesFailed };
}

let worldPromise: Promise<GeoJSON.FeatureCollection> | null = null;
export function loadWorld(): Promise<GeoJSON.FeatureCollection> {
  worldPromise ??= import('world-atlas/countries-50m.json').then((mod: any) => {
    const topo = mod.default ?? mod;
    const fc = feature(topo, topo.objects.countries) as unknown as GeoJSON.FeatureCollection;
    for (const f of fc.features) {
      const c = byNumeric.get(String(f.id).padStart(3, '0'));
      (f.properties as any).iso2 = c?.iso2 ?? null;
    }
    // Kosovo has no ISO numeric code in Natural Earth: identify by name
    for (const f of fc.features) if ((f.properties as any).name === 'Kosovo') (f.properties as any).iso2 = 'XK';
    // Polygons crossing the 180° meridian (Russia, Fiji…) would be drawn as bands across the map:
    // unwrap longitudes so each ring stays continuous (Leaflet renders beyond ±180 correctly).
    const unwrap = (ring: number[][]) => {
      let offset = 0;
      return ring.map((pt, i) => {
        if (i > 0) {
          const d = pt[0] - ring[i - 1][0];
          if (d > 180) offset -= 360;
          else if (d < -180) offset += 360;
        }
        return [pt[0] + offset, pt[1]];
      });
    };
    for (const f of fc.features) {
      const g = f.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
      if (g?.type === 'Polygon') g.coordinates = g.coordinates.map(unwrap);
      else if (g?.type === 'MultiPolygon') g.coordinates = g.coordinates.map((p) => p.map(unwrap));
    }
    return fc;
  });
  return worldPromise;
}

export interface WorldMapProps {
  colorFor: (iso2: string | null) => string;
  tooltipFor: (iso2: string | null, name: string) => string;
  onSelect?: (iso2: string) => void;
  selected?: string | null;
  markers?: { id: string; lat: number; lon: number; label: string; color?: string; onClick?: () => void }[];
  height?: string;
  className?: string;
  fitTo?: string | null;
}

export function WorldMap({ colorFor, tooltipFor, onSelect, selected, markers, height = 'h-[480px]', className, fitTo }: WorldMapProps) {
  const { ref, map, tilesFailed } = useLeaflet({ center: [20, 10], zoom: 2, worldCopyJump: true });
  const [world, setWorld] = useState<GeoJSON.FeatureCollection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const layerRef = useRef<L.GeoJSON | null>(null);
  const cb = useRef({ colorFor, tooltipFor, onSelect, selected });
  cb.current = { colorFor, tooltipFor, onSelect, selected };

  useEffect(() => {
    loadWorld().then(setWorld, (e) => setError(String(e?.message ?? e)));
  }, []);

  useEffect(() => {
    if (!map || !world) return;
    const layer = L.geoJSON(world, {
      style: (f) => {
        const iso = (f?.properties as any)?.iso2 ?? null;
        const sel = iso && iso === cb.current.selected;
        return { color: sel ? '#4A3025' : '#ffffff', weight: sel ? 2.5 : 0.7, fillColor: cb.current.colorFor(iso), fillOpacity: 0.78 };
      },
      onEachFeature: (f, lyr) => {
        const iso = (f.properties as any)?.iso2 ?? null;
        lyr.bindTooltip(() => cb.current.tooltipFor(iso, (f.properties as any)?.name ?? ''), { sticky: true, className: 'et-tip', direction: 'top' });
        lyr.on({
          mouseover: (e) => (e.target as L.Path).setStyle({ weight: 2, color: '#4A3025' }),
          mouseout: (e) => layer.resetStyle(e.target),
          click: () => iso && cb.current.onSelect?.(iso),
        });
      },
    }).addTo(map);
    layerRef.current = layer;
    return () => {
      layer.remove();
      layerRef.current = null;
    };
  }, [map, world]);

  // restyle when colours or selection change
  useEffect(() => {
    layerRef.current?.setStyle((f) => {
      const iso = (f?.properties as any)?.iso2 ?? null;
      const sel = iso && iso === selected;
      return { color: sel ? '#4A3025' : '#ffffff', weight: sel ? 2.5 : 0.7, fillColor: colorFor(iso), fillOpacity: 0.78 };
    });
  }, [colorFor, selected]);

  useEffect(() => {
    if (!map || !world || !fitTo) return;
    const f = world.features.find((x) => (x.properties as any).iso2 === fitTo);
    if (f) map.fitBounds(L.geoJSON(f).getBounds(), { maxZoom: 6, padding: [20, 20] });
  }, [map, world, fitTo]);

  useEffect(() => {
    if (!map || !markers?.length) return;
    const group = L.layerGroup(
      markers.map((mk) =>
        L.circleMarker([mk.lat, mk.lon], { radius: 6, color: '#fff', weight: 1.5, fillColor: mk.color ?? '#C65D32', fillOpacity: 0.95 })
          .bindTooltip(mk.label, { className: 'et-tip', direction: 'top' })
          .on('click', () => mk.onClick?.()),
      ),
    ).addTo(map);
    return () => {
      group.remove();
    };
  }, [map, markers]);

  return (
    <div className={cx('relative isolate overflow-hidden rounded-2xl border border-line', className)}>
      <div ref={ref} className={cx('w-full', height)} role="application" aria-label="Interactive world map" />
      {!world && !error && <div className="absolute inset-0 flex items-center justify-center bg-cream/70"><Loading label="Loading map…" /></div>}
      {error && <div className="absolute inset-x-3 top-3"><Notice tone="warn">Country shapes could not be loaded: {error}</Notice></div>}
      {tilesFailed && <div className="absolute bottom-8 left-3 right-3 z-[500]"><Notice tone="stale">Background map tiles are unavailable right now. Country shapes are still shown.</Notice></div>}
    </div>
  );
}

export function RegionMap({
  geojson,
  nameOf,
  colorFor,
  tooltipFor,
  onSelect,
  selected,
  height = 'h-[460px]',
}: {
  geojson: GeoJSON.FeatureCollection;
  nameOf: (f: GeoJSON.Feature) => string;
  colorFor: (name: string) => string;
  tooltipFor: (name: string) => string;
  onSelect: (name: string) => void;
  selected: string | null;
  height?: string;
}) {
  const { ref, map, tilesFailed } = useLeaflet({ zoom: 5 });
  const layerRef = useRef<L.GeoJSON | null>(null);
  const cb = useRef({ colorFor, tooltipFor, onSelect, nameOf, selected });
  cb.current = { colorFor, tooltipFor, onSelect, nameOf, selected };

  useEffect(() => {
    if (!map) return;
    const style = (f?: GeoJSON.Feature) => {
      const n = f ? cb.current.nameOf(f) : '';
      const sel = n === cb.current.selected;
      return { color: sel ? '#2b1a12' : '#ffffff', weight: sel ? 3 : 1, fillColor: cb.current.colorFor(n), fillOpacity: sel ? 0.92 : 0.75 };
    };
    const layer = L.geoJSON(geojson, {
      style,
      onEachFeature: (f, lyr) => {
        const n = cb.current.nameOf(f);
        lyr.bindTooltip(() => cb.current.tooltipFor(n), { sticky: true, className: 'et-tip', direction: 'top' });
        lyr.on({
          mouseover: (e) => (e.target as L.Path).setStyle({ weight: 2.5, color: '#4A3025' }),
          mouseout: (e) => (e.target as L.Path).setStyle(style(f)),
          click: () => cb.current.onSelect(n),
        });
        (lyr as any).getElement?.()?.setAttribute?.('aria-label', n);
      },
    }).addTo(map);
    layerRef.current = layer;
    map.fitBounds(layer.getBounds(), { padding: [10, 10] });
    return () => {
      layer.remove();
      layerRef.current = null;
    };
  }, [map, geojson]);

  useEffect(() => {
    layerRef.current?.setStyle((f) => {
      const n = f ? nameOf(f) : '';
      const sel = n === selected;
      return { color: sel ? '#2b1a12' : '#ffffff', weight: sel ? 3 : 1, fillColor: colorFor(n), fillOpacity: sel ? 0.92 : 0.75 };
    });
  }, [colorFor, selected, nameOf]);

  return (
    <div className="relative isolate overflow-hidden rounded-2xl border border-line">
      <div ref={ref} className={cx('w-full', height)} role="application" aria-label="Interactive regional map" />
      {tilesFailed && <div className="absolute bottom-8 left-3 right-3 z-[500]"><Notice tone="stale">Background map tiles are unavailable. Region shapes are still shown.</Notice></div>}
    </div>
  );
}

export function PointMap({ lat, lon, label, nearby = [], height = 'h-72' }: { lat: number; lon: number; label: string; nearby?: { lat: number; lon: number; label: string; href?: string }[]; height?: string }) {
  const { ref, map } = useLeaflet({ center: [lat, lon], zoom: 12 });
  useEffect(() => {
    if (!map) return;
    map.setView([lat, lon], 12);
    const main = L.circleMarker([lat, lon], { radius: 9, color: '#fff', weight: 2, fillColor: '#C65D32', fillOpacity: 1 }).bindTooltip(label, { permanent: true, direction: 'top', className: 'et-tip' }).addTo(map);
    const others = nearby.map((n) => L.circleMarker([n.lat, n.lon], { radius: 6, color: '#fff', weight: 1.5, fillColor: '#4A3025', fillOpacity: 0.9 }).bindTooltip(n.label, { className: 'et-tip', direction: 'top' }).addTo(map));
    if (nearby.length) map.fitBounds(L.latLngBounds([[lat, lon], ...nearby.map((n) => [n.lat, n.lon] as [number, number])]), { padding: [30, 30], maxZoom: 13 });
    return () => {
      main.remove();
      others.forEach((o) => o.remove());
    };
  }, [map, lat, lon, label, nearby]);
  return <div ref={ref} className={cx('isolate w-full overflow-hidden rounded-2xl border border-line', height)} role="application" aria-label={`Map showing ${label}`} />;
}
