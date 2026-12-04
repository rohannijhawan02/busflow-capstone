import React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bus, Clock, MapPin, LogOut } from 'lucide-react';
import { useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { io, Socket } from 'socket.io-client';
import MapboxView from '../components/MapboxView';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { distanceMeters } from '../services/bearing';
import { isValidLatLng, snapToRoute } from '../services/route-geometry';

interface LiveBusData {
  id: string;
  routeId: string;
  lat: number;
  lng: number;
  eta: number;
  occupancy: number;
  /** km/h from OTD VehiclePositions */
  speed?: number;
  lastUpdated: string;
  /** From OTD TripUpdates + static GTFS stop name (API) */
  nextStopName?: string | null;
}

interface RouteStopPoint {
  id: string;
  name: string;
  routeCode: string;
  lat: number;
  lng: number;
  sequence: number;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:4000';
const POSITION_EPSILON = 0.00003;
const TRAIL_LIMIT = 20;
const PREDICTION_IDLE_MS = 3500;

export default function PassengerTracking() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { busId } = useParams<{ busId: string }>();
  const [busData, setBusData] = useState<LiveBusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [trail, setTrail] = useState<Array<{ lat: number; lng: number; ts: number }>>([]);
  const [lastMovementAt, setLastMovementAt] = useState<number | null>(null);
  const [secondsSinceMove, setSecondsSinceMove] = useState(0);
  const [routeStops, setRouteStops] = useState<RouteStopPoint[]>([]);
  const [routeStopsLoading, setRouteStopsLoading] = useState(false);

  const routeKey = useMemo(() => routeStops.map((s) => s.id).join('|'), [routeStops]);
  const routePolyline = useMemo(() => {
    const sorted = [...routeStops].sort((a, b) => a.sequence - b.sequence);
    return sorted
      .filter((s) => isValidLatLng(s))
      .map((s) => ({ lat: s.lat, lng: s.lng }));
  }, [routeKey]);

  useEffect(() => {
    if (!busId) {
      toast.error('Bus not found');
      navigate('/passenger');
      return;
    }

    let mounted = true;

    const loadBus = async (silent = false) => {
      try {
        const res = await fetch(`${API_BASE}/buses/${encodeURIComponent(busId)}`);
        if (!res.ok) {
          throw new Error(`Unable to fetch bus ${busId}`);
        }
        const data = (await res.json()) as LiveBusData;
        if (mounted) {
          setBusData(data);
        }
      } catch {
        if (!silent) {
          toast.error('Failed to load live bus data');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    // Initial fetch + polling fallback.
    void loadBus();
    const interval = setInterval(() => void loadBus(true), 5000);

    // Real-time push updates from backend websocket.
    const socket: Socket = io(API_BASE, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });

    socket.on('connect', () => setIsLiveConnected(true));
    socket.on('disconnect', () => setIsLiveConnected(false));
    socket.on('connect_error', () => setIsLiveConnected(false));
    socket.on('bus:update', (incoming: LiveBusData) => {
      if (incoming?.id === busId && mounted) {
        setBusData(incoming);
      }
    });

    return () => {
      mounted = false;
      clearInterval(interval);
      socket.disconnect();
    };
  }, [busId, navigate]);

  useEffect(() => {
    if (!busData?.routeId) {
      setRouteStops([]);
      setRouteStopsLoading(false);
      return;
    }
    let cancelled = false;
    setRouteStopsLoading(true);
    const loadRouteStops = async () => {
      try {
        const res = await fetch(
          `${API_BASE}/route/stops/by-route?routeCode=${encodeURIComponent(String(busData.routeId))}`,
        );
        if (!res.ok) {
          if (!cancelled) {
            setRouteStops([]);
          }
          return;
        }
        const data = (await res.json()) as RouteStopPoint[];
        if (!cancelled && Array.isArray(data)) {
          setRouteStops([...data].sort((a, b) => a.sequence - b.sequence));
        }
      } catch {
        if (!cancelled) {
          setRouteStops([]);
        }
      } finally {
        if (!cancelled) {
          setRouteStopsLoading(false);
        }
      }
    };
    void loadRouteStops();
    return () => {
      cancelled = true;
    };
  }, [busData?.routeId]);

  useEffect(() => {
    if (!busData) return;
    const next = { lat: busData.lat, lng: busData.lng };

    setTrail((prev) => {
      const last = prev[prev.length - 1];
      const hasMoved =
        !last ||
        Math.abs(last.lat - next.lat) > POSITION_EPSILON ||
        Math.abs(last.lng - next.lng) > POSITION_EPSILON;
      if (!hasMoved) return prev;
      setLastMovementAt(Date.now());
      const updated = [...prev, { ...next, ts: Date.now() }];
      return updated.slice(-TRAIL_LIMIT);
    });
  }, [busData]);

  const isPredicting = lastMovementAt != null && secondsSinceMove * 1000 > PREDICTION_IDLE_MS;

  useEffect(() => {
    const timer = setInterval(() => {
      if (!lastMovementAt) return;
      setSecondsSinceMove(Math.max(0, Math.floor((Date.now() - lastMovementAt) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [lastMovementAt]);

  const getOccupancyColor = (occupancy: number) => {
    if (occupancy < 35) {
      return 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300';
    }
    if (occupancy < 70) {
      return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300';
    }
    return 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300';
  };

  const etaText = useMemo(() => {
    if (!busData || busData.eta <= 0) {
      return 'N/A';
    }
    return `${Math.max(1, Math.round(busData.eta / 60))} min`;
  }, [busData]);

  const occupancyText = useMemo(() => {
    if (!busData) {
      return 'N/A';
    }
    return `${Math.round(busData.occupancy)}%`;
  }, [busData]);

  const updatedAtText = useMemo(() => {
    if (!busData) {
      return '--';
    }
    const d = new Date(busData.lastUpdated);
    if (Number.isNaN(d.getTime())) {
      return '--';
    }
    return d.toLocaleTimeString();
  }, [busData]);

  const movementStatusText = useMemo(() => {
    if (isPredicting) return 'Predicting movement';
    if (!lastMovementAt) return 'Waiting for movement';
    if (secondsSinceMove < 3) return 'Moving now';
    return `Last moved ${secondsSinceMove}s ago`;
  }, [isPredicting, lastMovementAt, secondsSinceMove]);

  const movementDistanceText = useMemo(() => {
    if (trail.length < 2) return 'Moved -- m';
    const last = trail[trail.length - 1];
    const prev = trail[trail.length - 2];
    const meters = Math.round(distanceMeters(prev, last));
    return `Moved ${meters} m`;
  }, [trail]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300">
        Loading live bus tracking...
      </div>
    );
  }

  if (!busData) {
    return (
      <div className="h-screen flex items-center justify-center bg-white dark:bg-gray-900">
        <div className="text-center">
          <p className="text-gray-700 dark:text-gray-300 mb-4">Unable to load this bus right now.</p>
          <button
            onClick={() => navigate('/passenger')}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
          >
            Back to buses
          </button>
        </div>
      </div>
    );
  };

  const handleSignOut = () => {
    logout();
    toast.success('Signed out successfully!');
    setTimeout(() => navigate('/'), 500);
  };

  const displayPosition = busData ? { lat: busData.lat, lng: busData.lng } : null;
  if (!displayPosition || !isValidLatLng(displayPosition)) {
    return (
      <div className="h-screen flex items-center justify-center bg-white dark:bg-gray-900">
        <div className="text-center px-6">
          <p className="text-gray-700 dark:text-gray-300 mb-4">Waiting for a valid GPS position for this bus…</p>
          <button
            type="button"
            onClick={() => navigate('/passenger')}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
          >
            Back to buses
          </button>
        </div>
      </div>
    );
  }
  const snappedDisplayPosition =
    routePolyline.length > 1 ? snapToRoute(displayPosition, routePolyline) : displayPosition;
  const feedNextStop =
    busData.nextStopName != null && String(busData.nextStopName).trim() !== ''
      ? String(busData.nextStopName).trim()
      : null;

  let nextStopText = 'N/A';
  if (feedNextStop) {
    nextStopText = feedNextStop;
  } else if (routeStopsLoading) {
    nextStopText = 'Loading…';
  } else if (routeStops.length) {
    let closestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < routeStops.length; i++) {
      const stop = routeStops[i];
      const d = distanceMeters(snappedDisplayPosition, { lat: stop.lat, lng: stop.lng });
      if (d < bestDist) {
        bestDist = d;
        closestIdx = i;
      }
    }
    const nextIdx = Math.min(closestIdx + 1, routeStops.length - 1);
    nextStopText = routeStops[nextIdx]?.name ?? routeStops[closestIdx]?.name ?? 'N/A';
  } else if (busData.routeId) {
    nextStopText = 'No stop list for this route';
  }

  const sourceStop = routeStops.length > 0 ? routeStops[0] : null;
  const destStop = routeStops.length > 0 ? routeStops[routeStops.length - 1] : null;

  const markers = [
    ...(routePolyline.length >= 2
      ? [
          {
            id: 'route-source',
            lat: routePolyline[0].lat,
            lng: routePolyline[0].lng,
            type: 'stop' as const,
            variant: 'source' as const,
            label: sourceStop?.name ?? 'Source',
            info: 'Route start',
            popupHtml: `<div style="font-size:12px"><div style="font-weight:700;color:#15803d">Source</div><div>${sourceStop?.name ?? 'First stop'}</div></div>`,
          },
          {
            id: 'route-destination',
            lat: routePolyline[routePolyline.length - 1].lat,
            lng: routePolyline[routePolyline.length - 1].lng,
            type: 'stop' as const,
            variant: 'destination' as const,
            label: destStop?.name ?? 'Destination',
            info: 'Route end',
            popupHtml: `<div style="font-size:12px"><div style="font-weight:700;color:#b91c1c">Destination</div><div>${destStop?.name ?? 'Last stop'}</div></div>`,
          },
        ]
      : []),
    {
      id: busData.id,
      lat: displayPosition.lat,
      lng: displayPosition.lng,
      type: 'bus' as const,
      label: busData.id,
      info: `Route ${busData.routeId} - ETA ${etaText} - ${movementStatusText}`,
      speedMps: typeof busData.speed === 'number' ? (busData.speed * 1000) / 3600 : undefined,
      occupancy: busData.occupancy,
    },
  ];

  return (
    <div className="h-screen flex flex-col bg-white dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-6 py-4 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/passenger')} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-xl flex items-center justify-center">
                <Bus className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h1 className="font-semibold text-gray-900 dark:text-white">{busData.id}</h1>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Route {busData.routeId} {isLiveConnected ? '• Live' : '• Syncing'}
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <button
              onClick={handleSignOut}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Map Section */}
        <div className="flex-1 min-h-0">
          <MapboxView
            key={`${busData.id}-${routeKey}`}
            markers={markers}
            polyline={routePolyline.length > 1 ? routePolyline : trail.map((p) => ({ lat: p.lat, lng: p.lng }))}
            routeConstraint={routePolyline.length > 1 ? routePolyline : undefined}
            center={{ lat: snappedDisplayPosition.lat, lng: snappedDisplayPosition.lng }}
            zoom={16}
            followCenter={true}
            className="h-full w-full"
          />
        </div>

        {/* Bottom Info Panel */}
        <div className="bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 h-[320px] flex flex-col">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800">
            <div className="w-12 h-1 bg-gray-300 dark:bg-gray-700 rounded-full mx-auto mb-4"></div>
            
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span className="text-xs text-gray-600 dark:text-gray-400">ETA</span>
                </div>
                <div className="text-xl font-bold text-blue-600 dark:text-blue-400">{etaText}</div>
              </div>

              <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-1">
                  <MapPin className="w-4 h-4 text-green-600 dark:text-green-400" />
                  <span className="text-xs text-gray-600 dark:text-gray-400">Next Stop</span>
                </div>
                <div className="text-sm font-semibold text-green-600 dark:text-green-400 truncate">{nextStopText}</div>
              </div>

              <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
                <div className="text-xs text-gray-600 dark:text-gray-400 mb-1">Occupancy</div>
                <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${getOccupancyColor(busData.occupancy)}`}>
                  {occupancyText}
                </span>
              </div>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-3 text-right">Last update: {updatedAtText}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 text-right">{movementStatusText}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 text-right">{movementDistanceText}</p>
            {routePolyline.length >= 2 && sourceStop && destStop && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1 text-right truncate">
                {sourceStop.name} → {destStop.name}
              </p>
            )}
          </div>

          {/* Upcoming Stops */}
          <div className="flex-1 overflow-y-auto px-6 pb-4">
            <h3 className="font-semibold text-gray-900 dark:text-white mb-3 mt-2">Live Tracking Notes</h3>
            <div className="space-y-2">
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg text-sm text-gray-700 dark:text-gray-300">
                This bus location is fetched from live OTD feed, streamed over websocket, and smoothed between updates.
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg text-sm text-gray-700 dark:text-gray-300">
                Blue path follows the official stop sequence for this route; marker is snapped to that route line.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
