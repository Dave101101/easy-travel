// Minimal geometry helpers (no dependencies)

type Ring = number[][];

function inRing(pt: [number, number], ring: Ring): boolean {
  const [x, y] = pt;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi) inside = !inside;
  }
  return inside;
}

function inPolygon(pt: [number, number], poly: Ring[]): boolean {
  if (!inRing(pt, poly[0])) return false;
  for (let i = 1; i < poly.length; i++) if (inRing(pt, poly[i])) return false;
  return true;
}

/** Is [lon, lat] inside a GeoJSON Polygon/MultiPolygon feature? */
export function pointInFeature(lon: number, lat: number, f: GeoJSON.Feature): boolean {
  const g = f.geometry;
  if (!g) return false;
  if (g.type === 'Polygon') return inPolygon([lon, lat], g.coordinates as Ring[]);
  if (g.type === 'MultiPolygon') return (g.coordinates as Ring[][]).some((p) => inPolygon([lon, lat], p));
  return false;
}

/** Great-circle distance in km */
export function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
