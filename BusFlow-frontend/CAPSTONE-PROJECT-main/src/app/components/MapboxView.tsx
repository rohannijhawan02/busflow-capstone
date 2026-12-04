import React from 'react';
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MovementEngine } from '../services/movement-engine';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  type: 'bus' | 'stop';
  label: string;
  info?: string;
  /** Full popup HTML; overrides label+info when set */
  popupHtml?: string;
  /** Use muted marker (last known position may be old) */
  stale?: boolean;
  /** Live speed in m/s — enables dead-reckoning between websocket updates */
  speedMps?: number;
  /** Occupancy 0-100 — drives the colored ring (green / amber / red) */
  occupancy?: number;
  /** Optional explicit heading (deg from north). Else computed from previous→new. */
  bearing?: number;
  /** Route endpoint styling (first / last stop on the blue line). */
  variant?: 'source' | 'destination' | 'stop';
}

interface MapboxViewProps {
  markers?: MapMarker[];
  polyline?: Array<{ lat: number; lng: number }>;
  /** When set, bus markers are snapped and animated along this path (aligned with the blue route). */
  routeConstraint?: Array<{ lat: number; lng: number }>;
  /** Used only for first map mount (avoid remounting when live center moves) */
  center?: { lat: number; lng: number };
  zoom?: number;
  className?: string;
  followCenter?: boolean;
  /** When the set of marker ids changes, fit map to all markers (not on every position tick) */
  autoFitBounds?: boolean;
  /** Increment from parent to force a new fit-to-all (e.g. "Fit fleet" button) */
  refitBoundsSignal?: number;
}

export default function MapboxView({
  markers = [],
  polyline = [],
  routeConstraint,
  center = { lat: 28.6139, lng: 77.209 },
  zoom = 12,
  className = '',
  followCenter = false,
  autoFitBounds = false,
  refitBoundsSignal = 0,
}: MapboxViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const busLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const stopMarkerRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const engineRef = useRef<MovementEngine | null>(null);
  const baseTileRef = useRef<L.TileLayer | null>(null);
  const isInitialPositionedRef = useRef(false);
  const lastMarkerIdKeyRef = useRef<string>('');
  const lastRefitSignalRef = useRef<number>(0);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: true,
    });

    const isDark =
      typeof window !== 'undefined' &&
      (document.documentElement.classList.contains('dark') ||
        window.matchMedia?.('(prefers-color-scheme: dark)').matches);

    const lightUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
    const darkUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_labels_under/{z}/{x}/{y}{r}.png';

    const primaryTiles = L.tileLayer(isDark ? darkUrl : lightUrl, {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      maxZoom: 19,
      subdomains: 'abcd',
    });
    primaryTiles.addTo(map);
    baseTileRef.current = primaryTiles;

    let tileErrCount = 0;
    primaryTiles.on('tileerror', () => {
      tileErrCount += 1;
      if (tileErrCount < 4 || !baseTileRef.current) return;
      map.removeLayer(baseTileRef.current);
      const fallback = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      });
      fallback.addTo(map);
      baseTileRef.current = fallback;
    });

    if (!map.getPane('busPane')) {
      const busPane = map.createPane('busPane');
      busPane.style.zIndex = '650';
    }

    const stopGroup = L.layerGroup().addTo(map);
    const busGroup = L.layerGroup([], { pane: 'busPane' }).addTo(map);
    const engine = new MovementEngine();
    engine.attach(busGroup);

    map.whenReady(() => {
      map.invalidateSize();
    });

    mapRef.current = map;
    layerGroupRef.current = stopGroup;
    busLayerRef.current = busGroup;
    engineRef.current = engine;

    return () => {
      engine.detach();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      busLayerRef.current = null;
      engineRef.current = null;
      routeLineRef.current = null;
      stopMarkerRef.current.clear();
      baseTileRef.current = null;
      isInitialPositionedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- init once; center/zoom only seed first view
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const stopGroup = layerGroupRef.current;
    const engine = engineRef.current;
    if (!map || !stopGroup || !engine) {
      return;
    }

    if (polyline.length > 1) {
      const latLngs = polyline.map((p) => [p.lat, p.lng] as [number, number]);
      if (!routeLineRef.current) {
        routeLineRef.current = L.polyline(latLngs, { color: '#2563eb', weight: 5, opacity: 0.85 }).addTo(stopGroup);
      } else {
        routeLineRef.current.setLatLngs(latLngs);
      }
    } else if (routeLineRef.current) {
      stopGroup.removeLayer(routeLineRef.current);
      routeLineRef.current = null;
    }

    const constraint =
      routeConstraint && routeConstraint.length > 1 ? routeConstraint : polyline.length > 1 ? polyline : [];
    engine.setRoute(constraint);

    const busIds = new Set<string>();
    const stopIds = new Set<string>();

    for (const marker of markers) {
      const popupHtml =
        marker.popupHtml ??
        `<div style="font-size:12px"><div style="font-weight:600">${marker.label}</div>${
          marker.info ? `<div>${marker.info}</div>` : ''
        }</div>`;

      if (marker.type === 'bus') {
        busIds.add(marker.id);
        engine.upsert({
          id: marker.id,
          lat: marker.lat,
          lng: marker.lng,
          speedMps: marker.speedMps,
          occupancy: marker.occupancy,
          stale: marker.stale,
          bearing: marker.bearing,
          popupHtml,
        });
      } else {
        stopIds.add(marker.id);
        const existing = stopMarkerRef.current.get(marker.id);
        const latLng: L.LatLngExpression = [marker.lat, marker.lng];
        if (existing) {
          existing.setLatLng(latLng);
          existing.bindPopup(popupHtml);
        } else {
          const isSource = marker.variant === 'source';
          const isDest = marker.variant === 'destination';
          const m = L.circleMarker(latLng, {
            radius: isSource || isDest ? 9 : 6,
            color: isSource ? '#15803d' : isDest ? '#b91c1c' : '#2563eb',
            fillColor: isSource ? '#22c55e' : isDest ? '#ef4444' : '#3b82f6',
            fillOpacity: 0.95,
            weight: isSource || isDest ? 3 : 2,
          }).addTo(stopGroup);
          m.bindPopup(popupHtml);
          stopMarkerRef.current.set(marker.id, m);
        }
      }
    }

    engine.syncKeep(busIds);
    for (const [id, m] of stopMarkerRef.current) {
      if (!stopIds.has(id)) {
        stopGroup.removeLayer(m);
        stopMarkerRef.current.delete(id);
      }
    }

    const idKeySorted = [...markers.map((m) => m.id)].sort().join('|');
    const idSetChanged = idKeySorted !== lastMarkerIdKeyRef.current;
    const manualRefit =
      refitBoundsSignal > 0 && refitBoundsSignal !== lastRefitSignalRef.current;

    if (markers.length > 0 && (manualRefit || (autoFitBounds && idSetChanged))) {
      const pts = markers.map((m) => [m.lat, m.lng] as [number, number]);
      if (pts.length === 1) {
        map.setView(pts[0], Math.max(map.getZoom(), 13), { animate: true });
      } else {
        map.fitBounds(L.latLngBounds(pts), { padding: [56, 56], maxZoom: 14, animate: true });
      }
      isInitialPositionedRef.current = true;
      lastMarkerIdKeyRef.current = idKeySorted;
      if (manualRefit) lastRefitSignalRef.current = refitBoundsSignal;
    } else if (!isInitialPositionedRef.current) {
      map.setView([center.lat, center.lng], zoom, { animate: false });
      isInitialPositionedRef.current = true;
      lastMarkerIdKeyRef.current = idKeySorted;
      if (manualRefit) lastRefitSignalRef.current = refitBoundsSignal;
    } else if (followCenter) {
      map.panTo([center.lat, center.lng], { animate: true, duration: 0.8 });
      if (manualRefit) lastRefitSignalRef.current = refitBoundsSignal;
    } else if (manualRefit) {
      lastRefitSignalRef.current = refitBoundsSignal;
    }
  }, [markers, polyline, routeConstraint, center.lat, center.lng, zoom, followCenter, autoFitBounds, refitBoundsSignal]);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
