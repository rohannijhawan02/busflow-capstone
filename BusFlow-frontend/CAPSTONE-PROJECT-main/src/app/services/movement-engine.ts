import L from 'leaflet';
import {
  bearingDeg,
  distanceMeters,
  easeInOutQuad,
  projectBearingMeters,
  shortestBearingDelta,
  type LatLng,
} from './bearing';
import {
  bearingAlongPolyline,
  buildPolylineMetrics,
  isValidLatLng,
  pointAtAlongMeters,
  projectOntoPolylineForward,
  projectOntoPolylineMeters,
  resolveForwardAlong,
  type PolylineMetrics,
} from './route-geometry';

export interface BusUpdate {
  id: string;
  lat: number;
  lng: number;
  speedMps?: number;
  occupancy?: number;
  stale?: boolean;
  bearing?: number;
  popupHtml?: string;
}

interface Entity {
  id: string;
  marker: L.Marker;
  iconEl: HTMLElement | null;
  innerEl: HTMLElement | null;
  arrowEl: HTMLElement | null;
  from: LatLng;
  to: LatLng;
  alongFrom: number;
  alongTo: number;
  /** Furthest progress along route (source → destination), meters from start. */
  routeProgress: number;
  startedAt: number;
  duration: number;
  bearing: number;
  targetBearing: number;
  speedMps: number;
  occupancy: number;
  stale: boolean;
  lastUpdateMs: number;
  pulseUntil: number;
  lastRingColor: string;
  lastStale: boolean;
}

const STALE_AFTER_MS = 10_000;
const MIN_SEGMENT_MS = 400;
const MAX_SEGMENT_MS = 4_000;
const DEFAULT_SEGMENT_MS = 1_500;
const BEARING_TAU_MS = 220;
const BEARING_MIN_MOVE_M = 1.5;
const FRESH_PULSE_MS = 600;

export class MovementEngine {
  private layer: L.LayerGroup | null = null;
  private entities = new Map<string, Entity>();
  private routeMetrics: PolylineMetrics | null = null;
  private raf: number | null = null;
  private lastTickMs = 0;

  attach(layer: L.LayerGroup) {
    this.layer = layer;
    this.ensureRaf();
  }

  detach() {
    if (this.raf != null) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.lastTickMs = 0;
    if (this.layer) {
      for (const e of this.entities.values()) {
        this.layer.removeLayer(e.marker);
      }
    }
    this.entities.clear();
    this.layer = null;
    this.routeMetrics = null;
  }

  /** Blue route polyline — bus position is constrained to this path when set. */
  setRoute(points: LatLng[]) {
    this.routeMetrics = buildPolylineMetrics(points);
    if (!this.routeMetrics) return;
    for (const e of this.entities.values()) {
      const ll = e.marker.getLatLng();
      const proj = projectOntoPolylineForward(
        { lat: ll.lat, lng: ll.lng },
        this.routeMetrics,
        e.routeProgress,
      );
      const along = resolveForwardAlong(proj.along, e.routeProgress, this.routeMetrics.total);
      const pt = pointAtAlongMeters(this.routeMetrics, along);
      e.to = pt;
      e.from = pt;
      e.alongFrom = along;
      e.alongTo = along;
      e.routeProgress = along;
      e.marker.setLatLng([pt.lat, pt.lng]);
    }
  }

  upsert(update: BusUpdate) {
    if (!this.layer) return;
    if (!isValidLatLng(update)) return;

    const now = performance.now();
    let target: LatLng = { lat: update.lat, lng: update.lng };
    let alongTarget = 0;

    const existing = this.entities.get(update.id);
    const hintAlong = existing?.routeProgress ?? 0;

    if (this.routeMetrics) {
      const proj = projectOntoPolylineForward(target, this.routeMetrics, hintAlong);
      alongTarget = resolveForwardAlong(
        proj.along,
        hintAlong,
        this.routeMetrics.total,
      );
      target = pointAtAlongMeters(this.routeMetrics, alongTarget);
    }


    if (existing) {
      const sameTarget =
        Math.abs(existing.to.lat - target.lat) < 1e-9 &&
        Math.abs(existing.to.lng - target.lng) < 1e-9;
      const sameOcc = (update.occupancy ?? existing.occupancy) === existing.occupancy;
      const sameSpeed = (update.speedMps ?? existing.speedMps) === existing.speedMps;
      const sameStale = !!update.stale === existing.stale;
      if (sameTarget && sameOcc && sameSpeed && sameStale) {
        if (update.popupHtml) existing.marker.bindPopup(update.popupHtml);
        return;
      }
    }

    if (!existing) {
      const marker = L.marker([target.lat, target.lng], {
        icon: buildIcon(update.occupancy ?? 0, update.stale ?? false),
        riseOnHover: true,
        riseOffset: 1000,
        zIndexOffset: 1000,
        keyboard: false,
      }).addTo(this.layer);
      if (update.popupHtml) marker.bindPopup(update.popupHtml);
      const ringColor = ringColorFor(update.occupancy ?? 0, update.stale ?? false);
      this.entities.set(update.id, {
        id: update.id,
        marker,
        iconEl: null,
        innerEl: null,
        arrowEl: null,
        from: target,
        to: target,
        alongFrom: alongTarget,
        alongTo: alongTarget,
        routeProgress: alongTarget,
        startedAt: now,
        duration: 0,
        bearing: update.bearing ?? (this.routeMetrics ? bearingAlongPolyline(this.routeMetrics, alongTarget) : 0),
        targetBearing: update.bearing ?? 0,
        speedMps: update.speedMps ?? 0,
        occupancy: update.occupancy ?? 0,
        stale: !!update.stale,
        lastUpdateMs: now,
        pulseUntil: now + FRESH_PULSE_MS,
        lastRingColor: ringColor,
        lastStale: !!update.stale,
      });
      const ent = this.entities.get(update.id)!;
      if (ent.targetBearing === 0 && this.routeMetrics) {
        ent.targetBearing = bearingAlongPolyline(this.routeMetrics, alongTarget);
        ent.bearing = ent.targetBearing;
      }
      this.ensureRaf();
      return;
    }

    const ll = existing.marker.getLatLng();
    const current: LatLng = { lat: ll.lat, lng: ll.lng };
    const dtMs = now - existing.lastUpdateMs;
    const moved = distanceMeters(current, target);

    let alongFrom = existing.routeProgress;
    if (this.routeMetrics) {
      alongFrom = projectOntoPolylineForward(current, this.routeMetrics, existing.routeProgress).along;
      alongFrom = resolveForwardAlong(alongFrom, existing.routeProgress, this.routeMetrics.total);
    }

    if (this.routeMetrics) {
      alongTarget = resolveForwardAlong(alongTarget, alongFrom, this.routeMetrics.total);
      target = pointAtAlongMeters(this.routeMetrics, alongTarget);
    }

    existing.from = current;
    existing.to = target;
    existing.alongFrom = alongFrom;
    existing.alongTo = alongTarget;
    existing.routeProgress = Math.max(existing.routeProgress, alongTarget);
    existing.startedAt = now;
    existing.duration = clamp(dtMs > 0 ? dtMs : DEFAULT_SEGMENT_MS, MIN_SEGMENT_MS, MAX_SEGMENT_MS);

    if (update.bearing != null) {
      existing.targetBearing = update.bearing;
    } else if (this.routeMetrics) {
      existing.targetBearing = bearingAlongPolyline(this.routeMetrics, alongTarget);
    } else if (moved >= BEARING_MIN_MOVE_M) {
      existing.targetBearing = bearingDeg(current, target);
    }

    existing.speedMps = update.speedMps ?? existing.speedMps;
    existing.occupancy = update.occupancy ?? existing.occupancy;
    existing.stale = !!update.stale;
    existing.lastUpdateMs = now;
    existing.pulseUntil = now + FRESH_PULSE_MS;
    if (update.popupHtml) existing.marker.bindPopup(update.popupHtml);

    this.ensureRaf();
  }

  syncKeep(keepIds: Set<string>) {
    if (!this.layer) return;
    for (const [id, e] of this.entities) {
      if (!keepIds.has(id)) {
        this.layer.removeLayer(e.marker);
        this.entities.delete(id);
      }
    }
  }

  getLatLng(id: string): L.LatLng | null {
    return this.entities.get(id)?.marker.getLatLng() ?? null;
  }

  hasAny(): boolean {
    return this.entities.size > 0;
  }

  private ensureRaf() {
    if (this.raf != null) return;
    const tick = (ts: number) => {
      this.raf = requestAnimationFrame(tick);
      const dt = this.lastTickMs ? ts - this.lastTickMs : 16;
      this.lastTickMs = ts;
      const wallNow = performance.now();
      for (const e of this.entities.values()) {
        this.step(e, ts, dt, wallNow);
      }
    };
    this.raf = requestAnimationFrame(tick);
  }

  private step(e: Entity, ts: number, dt: number, wallNow: number) {
    let next: LatLng;
    const elapsed = ts - e.startedAt;
    const route = this.routeMetrics;

    if (route && route.total > 0) {
      let along: number;
      if (e.duration > 0 && elapsed < e.duration) {
        const t = easeInOutQuad(elapsed / e.duration);
        const startAlong = Math.min(e.alongFrom, e.alongTo);
        const endAlong = Math.max(e.alongFrom, e.alongTo);
        along = startAlong + (endAlong - startAlong) * t;
      } else {
        along = e.alongTo;
        const idleMs = wallNow - e.lastUpdateMs;
        if (!e.stale && e.speedMps > 0.5 && idleMs < STALE_AFTER_MS) {
          along += e.speedMps * (dt / 1000);
          along = clamp(along, e.routeProgress, route.total);
        }
      }
      e.routeProgress = Math.max(e.routeProgress, along);
      along = Math.max(along, e.routeProgress - 70);
      next = pointAtAlongMeters(route, along);
      e.targetBearing = bearingAlongPolyline(route, along);
    } else {
      if (e.duration > 0 && elapsed < e.duration) {
        const t = easeInOutQuad(elapsed / e.duration);
        next = {
          lat: e.from.lat + (e.to.lat - e.from.lat) * t,
          lng: e.from.lng + (e.to.lng - e.from.lng) * t,
        };
      } else {
        next = { lat: e.to.lat, lng: e.to.lng };
        const idleMs = wallNow - e.lastUpdateMs;
        if (!e.stale && e.speedMps > 0.5 && idleMs < STALE_AFTER_MS) {
          const meters = e.speedMps * (dt / 1000);
          next = projectBearingMeters(next, e.bearing, meters);
          e.from = next;
          e.to = next;
        }
      }
    }

    e.marker.setLatLng([next.lat, next.lng] as L.LatLngExpression);

    const delta = shortestBearingDelta(e.bearing, e.targetBearing);
    if (Math.abs(delta) > 0.1) {
      const k = Math.min(1, dt / BEARING_TAU_MS);
      e.bearing = (e.bearing + delta * k + 360) % 360;
    }

    if (!e.iconEl) {
      e.iconEl = e.marker.getElement();
      if (e.iconEl) {
        e.innerEl = e.iconEl.querySelector<HTMLElement>('.bus-marker');
        e.arrowEl = e.iconEl.querySelector<HTMLElement>('.bus-marker__arrow');
      }
    }

    if (e.arrowEl) {
      e.arrowEl.style.transform = `translate(-50%, -50%) rotate(${e.bearing.toFixed(1)}deg)`;
    }

    if (e.innerEl) {
      if (e.stale !== e.lastStale) {
        e.innerEl.classList.toggle('is-stale', e.stale);
        e.lastStale = e.stale;
      }
      const ringColor = ringColorFor(e.occupancy, e.stale);
      if (ringColor !== e.lastRingColor) {
        e.innerEl.style.setProperty('--ring', ringColor);
        e.lastRingColor = ringColor;
      }
      const isPulsing = wallNow < e.pulseUntil;
      e.innerEl.classList.toggle('is-fresh', isPulsing);
    }
  }
}

function clamp(n: number, lo: number, hi: number) {
  return n < lo ? lo : n > hi ? hi : n;
}

function ringColorFor(occupancy: number, stale: boolean): string {
  if (stale) return '#b45309';
  if (occupancy >= 70) return '#dc2626';
  if (occupancy >= 40) return '#f59e0b';
  return '#16a34a';
}

function buildIcon(occupancy: number, stale: boolean): L.DivIcon {
  const ring = ringColorFor(occupancy, stale);
  return new L.DivIcon({
    className: 'bus-marker-leaflet',
    html:
      `<div class="bus-marker${stale ? ' is-stale' : ''}" style="--ring:${ring}">` +
      `<div class="bus-marker__pulse"></div>` +
      `<div class="bus-marker__ring"></div>` +
      `<div class="bus-marker__core">🚌</div>` +
      `<div class="bus-marker__arrow"></div>` +
      `</div>`,
    iconSize: [56, 56],
    iconAnchor: [28, 28],
    popupAnchor: [0, -26],
  });
}
