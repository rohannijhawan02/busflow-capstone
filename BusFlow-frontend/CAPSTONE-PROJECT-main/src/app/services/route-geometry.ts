import { bearingDeg, distanceMeters, type LatLng } from './bearing';

export type PolylineMetrics = {
  points: LatLng[];
  cum: number[];
  total: number;
};

export function isValidLatLng(p: { lat: number; lng: number }): boolean {
  return (
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lng) &&
    Math.abs(p.lat) <= 90 &&
    Math.abs(p.lng) <= 180 &&
    !(Math.abs(p.lat) < 1e-5 && Math.abs(p.lng) < 1e-5)
  );
}

export function buildPolylineMetrics(points: LatLng[]): PolylineMetrics | null {
  if (points.length < 2) return null;
  const cum: number[] = [0];
  for (let i = 0; i < points.length - 1; i++) {
    cum.push(cum[i] + distanceMeters(points[i], points[i + 1]));
  }
  return { points, cum, total: cum[cum.length - 1] };
}

/** Max backward slide along route when GPS jitters (meters). */
export const ROUTE_MAX_BACKTRACK_M = 70;

/**
 * Project GPS onto the route, biased toward forward travel (source → destination).
 * Uses `hintAlong` so the bus does not jump to a distant parallel segment on long routes.
 */
export function projectOntoPolylineForward(
  point: LatLng,
  m: PolylineMetrics,
  hintAlong = 0,
  maxBacktrackM = ROUTE_MAX_BACKTRACK_M,
): { lat: number; lng: number; along: number } {
  const minAlong = Math.max(0, hintAlong - maxBacktrackM);
  let bestAlong = 0;
  let bestPt = m.points[0];
  let bestDist = Number.POSITIVE_INFINITY;

  for (let i = 0; i < m.points.length - 1; i++) {
    const segEnd = m.cum[i + 1];
    if (segEnd < minAlong - 1) continue;

    const a = m.points[i];
    const b = m.points[i + 1];
    const segLen = distanceMeters(a, b);
    const abLat = b.lat - a.lat;
    const abLng = b.lng - a.lng;
    const ab2 = abLat * abLat + abLng * abLng;
    if (ab2 <= 1e-12) continue;
    const apLat = point.lat - a.lat;
    const apLng = point.lng - a.lng;
    const t = Math.max(0, Math.min(1, (apLat * abLat + apLng * abLng) / ab2));
    let alongSeg = m.cum[i] + t * segLen;
    if (alongSeg < minAlong) {
      alongSeg = minAlong;
    }
    const proj = pointAtAlongMeters(m, alongSeg);
    const d = distanceMeters(point, proj);
    if (d < bestDist) {
      bestDist = d;
      bestPt = proj;
      bestAlong = alongSeg;
    }
  }

  if (bestDist === Number.POSITIVE_INFINITY) {
    return projectOntoPolylineMeters(point, m);
  }
  return { lat: bestPt.lat, lng: bestPt.lng, along: bestAlong };
}

/** Clamp GPS-derived progress so the bus moves source → destination, not backward along the line. */
export function resolveForwardAlong(
  rawAlong: number,
  currentAlong: number,
  total: number,
  maxBacktrackM = ROUTE_MAX_BACKTRACK_M,
): number {
  const floor = Math.max(0, currentAlong - maxBacktrackM);
  return Math.max(0, Math.min(total, Math.max(rawAlong, floor)));
}

/** Closest point on polyline + distance from start along the path (meters). */
export function projectOntoPolylineMeters(
  point: LatLng,
  m: PolylineMetrics,
): { lat: number; lng: number; along: number } {
  let bestAlong = 0;
  let bestPt = m.points[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < m.points.length - 1; i++) {
    const a = m.points[i];
    const b = m.points[i + 1];
    const segLen = distanceMeters(a, b);
    const abLat = b.lat - a.lat;
    const abLng = b.lng - a.lng;
    const ab2 = abLat * abLat + abLng * abLng;
    if (ab2 <= 1e-12) continue;
    const apLat = point.lat - a.lat;
    const apLng = point.lng - a.lng;
    const t = Math.max(0, Math.min(1, (apLat * abLat + apLng * abLng) / ab2));
    const proj = { lat: a.lat + t * abLat, lng: a.lng + t * abLng };
    const d = distanceMeters(point, proj);
    if (d < bestDist) {
      bestDist = d;
      bestPt = proj;
      bestAlong = m.cum[i] + t * segLen;
    }
  }
  return { lat: bestPt.lat, lng: bestPt.lng, along: bestAlong };
}

export function pointAtAlongMeters(m: PolylineMetrics, along: number): LatLng {
  if (along <= 0) return m.points[0];
  if (along >= m.total) return m.points[m.points.length - 1];
  for (let i = 0; i < m.points.length - 1; i++) {
    const segStart = m.cum[i];
    const segEnd = m.cum[i + 1];
    if (along <= segEnd) {
      const segLen = segEnd - segStart;
      const t = segLen > 1e-6 ? (along - segStart) / segLen : 0;
      const a = m.points[i];
      const b = m.points[i + 1];
      return { lat: a.lat + t * (b.lat - a.lat), lng: a.lng + t * (b.lng - a.lng) };
    }
  }
  return m.points[m.points.length - 1];
}

/** Bearing (deg) of the polyline segment at `along` meters. */
export function bearingAlongPolyline(m: PolylineMetrics, along: number): number {
  const clamped = Math.max(0, Math.min(along, m.total));
  for (let i = 0; i < m.points.length - 1; i++) {
    if (clamped <= m.cum[i + 1] + 1e-6) {
      return bearingDeg(m.points[i], m.points[i + 1]);
    }
  }
  const n = m.points.length;
  if (n >= 2) return bearingDeg(m.points[n - 2], m.points[n - 1]);
  return 0;
}

/** Nearest point on route polyline (legacy helper). */
export function snapToRoute(point: LatLng, route: LatLng[]): LatLng {
  const m = buildPolylineMetrics(route);
  if (!m) return point;
  const p = projectOntoPolylineMeters(point, m);
  return { lat: p.lat, lng: p.lng };
}
