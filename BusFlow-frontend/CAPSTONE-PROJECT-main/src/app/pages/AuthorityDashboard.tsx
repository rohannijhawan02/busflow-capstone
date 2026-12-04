import { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Map,
  Bus,
  AlertTriangle,
  TrendingUp,
  Activity,
  CheckCircle,
  ArrowLeft,
  LogOut,
  LocateFixed,
} from 'lucide-react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { io, Socket } from 'socket.io-client';
import MapboxView from '../components/MapboxView';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:4000';
const MAX_OCCUPANCY_PCT = 50;
/** Bus considered inactive if OTD / telemetry has not updated within this window. */
const STALE_MS = 25 * 60 * 1000;
const DELHI_CENTER = { lat: 28.6139, lng: 77.209 };

interface LiveBus {
  id: string;
  routeId: string;
  lat: number;
  lng: number;
  speed: number;
  occupancy: number;
  eta: number;
  nextStopName: string | null;
  lastUpdated: string;
}

interface EmergencyAlertRow {
  id: string;
  busId: string;
  routeId: string;
  message: string;
  severity: string;
  status: string;
  lat: number;
  lng: number;
  createdAt: string;
}

function formatEtaSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '';
  if (sec < 60) return `ETA ${sec}s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `ETA ${m}m`;
  const h = Math.floor(m / 60);
  return `ETA ${h}h ${m % 60}m`;
}

function formatRelativeTime(iso: string): string {
  const sec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

function isBusStale(bus: LiveBus): boolean {
  const t = new Date(bus.lastUpdated).getTime();
  return !Number.isFinite(t) || Date.now() - t > STALE_MS;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface RouteStopPoint {
  id: string;
  name: string;
  routeCode: string;
  lat: number;
  lng: number;
  sequence: number;
}

type Tab = 'overview' | 'map' | 'buses' | 'alerts';

export default function AuthorityDashboard() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [buses, setBuses] = useState<LiveBus[]>([]);
  const [routeCount, setRouteCount] = useState<number>(0);
  const [peakHours, setPeakHours] = useState<{ hour: string; passengers: number }[]>([]);
  const [alerts, setAlerts] = useState<EmergencyAlertRow[]>([]);
  const [liveConnected, setLiveConnected] = useState(false);
  const [showStaleOnMap, setShowStaleOnMap] = useState(true);
  const [routeOverlayBusId, setRouteOverlayBusId] = useState<string>('');
  const [mapRouteFilter, setMapRouteFilter] = useState<string>('');
  const [routePolyline, setRoutePolyline] = useState<Array<{ lat: number; lng: number }>>([]);
  const [mapRefitSignal, setMapRefitSignal] = useState(0);

  const loadBuses = async () => {
    try {
      const res = await fetch(`${API_BASE}/buses`);
      if (!res.ok) throw new Error('buses');
      const data = (await res.json()) as LiveBus[];
      if (Array.isArray(data)) setBuses(data);
    } catch {
      toast.error('Could not load live buses');
    }
  };

  const loadAuthorityAnalytics = async () => {
    try {
      const res = await fetch(`${API_BASE}/analytics/authority`);
      if (res.status === 404) {
        toast.error(
          'Analytics API not found (404). Restart the backend from the project’s backend folder: npm run start:dev',
          { duration: 9000 },
        );
        return;
      }
      if (!res.ok) {
        toast.error(`Could not load analytics (HTTP ${res.status})`);
        return;
      }
      const data = (await res.json()) as {
        routeCount: number;
        peakHours: { hour: string; passengers: number }[];
      };
      if (typeof data.routeCount === 'number') setRouteCount(data.routeCount);
      if (Array.isArray(data.peakHours)) setPeakHours(data.peakHours);
    } catch {
      toast.error('Could not load analytics — check VITE_API_BASE_URL and that the API is running');
    }
  };

  const loadAlerts = async () => {
    try {
      const res = await fetch(`${API_BASE}/emergency/alerts?limit=80`);
      if (!res.ok) throw new Error('alerts');
      const data = (await res.json()) as EmergencyAlertRow[];
      if (Array.isArray(data)) setAlerts(data);
    } catch {
      toast.error('Could not load emergency alerts');
    }
  };

  useEffect(() => {
    void loadAuthorityAnalytics();
    const analyticsPoll = setInterval(() => void loadAuthorityAnalytics(), 120_000);
    return () => clearInterval(analyticsPoll);
  }, []);

  useEffect(() => {
    void loadAlerts();
  }, []);

  useEffect(() => {
    void loadBuses();
    const intervalMs = activeTab === 'buses' ? 4000 : 8000;
    const poll = setInterval(() => void loadBuses(), intervalMs);
    return () => clearInterval(poll);
  }, [activeTab]);

  useEffect(() => {
    const socket: Socket = io(API_BASE, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    socket.on('connect', () => setLiveConnected(true));
    socket.on('disconnect', () => setLiveConnected(false));
    socket.on('connect_error', () => setLiveConnected(false));

    socket.on('bus:update', (incoming: LiveBus) => {
      setBuses((prev) => {
        const idx = prev.findIndex((b) => b.id === incoming.id);
        if (idx === -1) return [incoming, ...prev];
        const copy = [...prev];
        copy[idx] = incoming;
        return copy;
      });
    });

    socket.on('buses:removed', (ids: unknown) => {
      const list = Array.isArray(ids) ? ids : [];
      const drop = new Set(list.map((x) => String(x)));
      if (!drop.size) return;
      setBuses((prev) => prev.filter((b) => !drop.has(b.id)));
    });

    socket.on('alert:emergency', (row: EmergencyAlertRow) => {
      if (row?.id) {
        setAlerts((prev) => {
          if (prev.some((a) => a.id === row.id)) return prev;
          return [row, ...prev];
        });
        toast.warning(`Emergency: ${row.busId} — ${row.message?.slice(0, 80) ?? ''}`, {
          duration: 8000,
        });
      }
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!mapRouteFilter || !routeOverlayBusId) return;
    const bus = buses.find((b) => b.id === routeOverlayBusId);
    if (!bus || String(bus.routeId) !== mapRouteFilter) {
      setRouteOverlayBusId('');
    }
  }, [mapRouteFilter, routeOverlayBusId, buses]);

  /** Picking "Route line" implies viewing that route—match Fleet route so other routes don't stay on the map. */
  useEffect(() => {
    if (!routeOverlayBusId) return;
    const bus = buses.find((b) => b.id === routeOverlayBusId);
    if (!bus) return;
    const code = String(bus.routeId);
    setMapRouteFilter((prev) => (prev === code ? prev : code));
  }, [routeOverlayBusId, buses]);

  const overlayRouteCode = useMemo(() => {
    const b = buses.find((x) => x.id === routeOverlayBusId);
    return b?.routeId ?? '';
  }, [buses, routeOverlayBusId]);

  useEffect(() => {
    if (!overlayRouteCode) {
      setRoutePolyline([]);
      return;
    }
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(
          `${API_BASE}/route/stops/by-route?routeCode=${encodeURIComponent(overlayRouteCode)}`,
        );
        if (!res.ok) throw new Error('stops');
        const data = (await res.json()) as RouteStopPoint[];
        if (cancelled || !Array.isArray(data) || data.length < 2) {
          if (!cancelled) setRoutePolyline([]);
          return;
        }
        const sorted = [...data].sort((a, b) => a.sequence - b.sequence);
        setRoutePolyline(sorted.map((s) => ({ lat: s.lat, lng: s.lng })));
      } catch {
        if (!cancelled) setRoutePolyline([]);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [overlayRouteCode]);

  useEffect(() => {
    if (activeTab === 'map' && buses.length > 0) {
      setMapRefitSignal((n) => n + 1);
    }
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps -- refit when entering map

  const totalBuses = buses.length;
  const activeBuses = useMemo(() => buses.filter((b) => !isBusStale(b)).length, [buses]);
  const openAlertsCount = useMemo(() => alerts.filter((a) => a.status === 'open').length, [alerts]);

  const distinctFleetRoutes = useMemo(() => {
    const codes = [...new Set(buses.map((b) => String(b.routeId)))];
    return codes.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [buses]);

  const fleetMarkers = useMemo(() => {
    let list = showStaleOnMap ? buses : buses.filter((b) => !isBusStale(b));
    if (mapRouteFilter) {
      list = list.filter((b) => String(b.routeId) === mapRouteFilter);
    }
    return list.map((bus) => {
      const stale = isBusStale(bus);
      const mapsUrl = `https://www.google.com/maps?q=${bus.lat},${bus.lng}`;
      const popupHtml = `<div style="font-size:12px;line-height:1.45;max-width:240px">
  <div style="font-weight:700;font-size:13px;margin-bottom:4px">${escapeHtml(bus.id)}</div>
  <div>Route <strong>${escapeHtml(String(bus.routeId))}</strong></div>
  <div>Occupancy: ${bus.occupancy} / ${MAX_OCCUPANCY_PCT}</div>
  <div>Speed: ${Number(bus.speed).toFixed(1)} km/h · ETA ~${bus.eta}s</div>
  <div>Next stop: ${escapeHtml(bus.nextStopName ?? '—')}</div>
  <div style="color:#666;margin-top:6px;font-size:11px">OTD updated ${escapeHtml(formatRelativeTime(bus.lastUpdated))}${stale ? ' · <span style="color:#b45309">stale position</span>' : ''}</div>
  <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:8px;color:#047857;font-weight:600">Google Maps →</a>
</div>`;
      return {
        id: bus.id,
        lat: bus.lat,
        lng: bus.lng,
        type: 'bus' as const,
        label: bus.id,
        info: `Route ${bus.routeId} · ${bus.occupancy}/${MAX_OCCUPANCY_PCT} pax`,
        stale,
        popupHtml,
        speedMps: typeof bus.speed === 'number' ? (bus.speed * 1000) / 3600 : undefined,
        occupancy: bus.occupancy,
      };
    });
  }, [buses, showStaleOnMap, mapRouteFilter]);

  const mapMarkersLive = useMemo(() => fleetMarkers.filter((m) => !m.stale).length, [fleetMarkers]);
  const mapMarkersStale = useMemo(() => fleetMarkers.filter((m) => m.stale).length, [fleetMarkers]);

  const fleetRows = useMemo(() => {
    return [...buses].sort(
      (a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime(),
    );
  }, [buses]);

  const [, setFleetClock] = useState(0);
  useEffect(() => {
    if (activeTab !== 'buses') return;
    const id = setInterval(() => setFleetClock((n) => n + 1), 15_000);
    return () => clearInterval(id);
  }, [activeTab]);

  const busesForRouteLineSelect = useMemo(() => {
    if (!mapRouteFilter) return buses;
    return buses.filter((b) => String(b.routeId) === mapRouteFilter);
  }, [buses, mapRouteFilter]);

  const handleSignOut = () => {
    logout();
    toast.success('Signed out successfully!');
    setTimeout(() => navigate('/'), 500);
  };

  const getSeverityStyles = (severity: string) => {
    switch (severity?.toLowerCase()) {
      case 'critical':
        return 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200';
      case 'warning':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200';
      case 'info':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200';
      case 'success':
        return 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200';
    }
  };

  return (
    <div className="h-screen flex bg-gray-50 dark:bg-gray-900">
      <div className="w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col">
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white mb-4 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="text-sm">Back to Home</span>
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-600 rounded-xl flex items-center justify-center">
              <Bus className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-semibold text-gray-900 dark:text-white">BusFlow</h1>
              <p className="text-xs text-gray-600 dark:text-gray-400">Authority Portal · Delhi OTD</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            Live:{' '}
            <span className={liveConnected ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
              {liveConnected ? 'connected' : 'reconnecting…'}
            </span>
          </p>
        </div>

        <nav className="flex-1 p-4">
          {(
            [
              ['overview', LayoutDashboard, 'Overview'],
              ['map', Map, 'Live Map'],
              ['buses', Bus, 'Buses'],
              ['alerts', AlertTriangle, 'Alerts'],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl mb-2 transition-colors ${
                activeTab === id
                  ? 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="font-medium">{label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-200 dark:border-gray-700">
          <ThemeToggle />
        </div>

        <div className="p-4 border-t border-gray-200 dark:border-gray-700">
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl mb-2 transition-colors text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-900">
        {activeTab === 'overview' && (
          <div className="p-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-6">Overview</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
                    <Bus className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                  </div>
                  <TrendingUp className="w-5 h-5 text-green-600 dark:text-green-400" />
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{totalBuses}</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Total buses (OTD feed)</div>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
                    <Activity className="w-6 h-6 text-green-600 dark:text-green-400" />
                  </div>
                  <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{activeBuses}</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Active (recent position)</div>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
                    <Map className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                  </div>
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{routeCount}</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Routes in catalogue</div>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-xl flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400" />
                  </div>
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{openAlertsCount}</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Open emergency alerts</div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Peak hours · avg occupancy</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-6">
                From driver / telemetry occupancy logs (IST, last 14 days). Grows as crews use passenger counts.
              </p>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={peakHours.length ? peakHours : [{ hour: '—', passengers: 0 }]}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.2} />
                  <XAxis dataKey="hour" tick={{ fill: '#9ca3af', fontSize: 12 }} />
                  <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1f2937',
                      border: '1px solid #374151',
                      borderRadius: '8px',
                    }}
                    labelStyle={{ color: '#e5e7eb' }}
                    itemStyle={{ color: '#e5e7eb' }}
                  />
                  <Bar dataKey="passengers" fill="#047857" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {activeTab === 'map' && (
          <div className="h-full flex flex-col min-h-[calc(100vh-0px)]">
            <div className="p-4 md:p-6 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 space-y-4">
              <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-semibold text-gray-900 dark:text-white">Live fleet · Delhi NCR</h2>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                    OTD positions (Socket + poll). Route filter:{' '}
                    <strong className="text-gray-800 dark:text-gray-200">
                      {mapRouteFilter || 'all routes'}
                    </strong>
                    . Showing {fleetMarkers.length} marker{fleetMarkers.length !== 1 ? 's' : ''} ({mapMarkersLive}{' '}
                    live, {mapMarkersStale} stale{!showStaleOnMap ? ' · stale positions hidden' : ''}).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMapRefitSignal((n) => n + 1)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium shadow-sm shrink-0"
                >
                  <LocateFixed className="w-4 h-4" />
                  Fit fleet on map
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <label className="inline-flex items-center gap-2 text-gray-700 dark:text-gray-300">
                  <span className="text-gray-500 dark:text-gray-400 shrink-0">Fleet route</span>
                  <select
                    value={mapRouteFilter}
                    onChange={(e) => setMapRouteFilter(e.target.value)}
                    className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white px-3 py-1.5 min-w-[140px]"
                  >
                    <option value="">All routes</option>
                    {distinctFleetRoutes.map((code) => (
                      <option key={code} value={code}>
                        Route {code}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer text-gray-700 dark:text-gray-300">
                  <input
                    type="checkbox"
                    checked={showStaleOnMap}
                    onChange={(e) => setShowStaleOnMap(e.target.checked)}
                    className="rounded border-gray-300 text-green-600 focus:ring-green-500"
                  />
                  Show last-known positions (stale)
                </label>
                <label className="inline-flex items-center gap-2 text-gray-700 dark:text-gray-300">
                  <span className="text-gray-500 dark:text-gray-400">
                    Route line <span className="text-xs opacity-80">(sets route filter)</span>
                  </span>
                  <select
                    value={routeOverlayBusId}
                    onChange={(e) => setRouteOverlayBusId(e.target.value)}
                    className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white px-3 py-1.5 min-w-[180px]"
                  >
                    <option value="">None</option>
                    {busesForRouteLineSelect.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.id} · route {b.routeId}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <div className="flex-1 min-h-[480px]">
              <MapboxView
                markers={fleetMarkers}
                polyline={routePolyline}
                center={DELHI_CENTER}
                zoom={11}
                autoFitBounds
                refitBoundsSignal={mapRefitSignal}
                className="h-full w-full min-h-[480px]"
              />
            </div>
          </div>
        )}

        {activeTab === 'buses' && (
          <div className="p-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-6">Fleet</h2>

            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-600">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900 dark:text-white">Bus</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900 dark:text-white">Route</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900 dark:text-white">Next stop</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900 dark:text-white">Status</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900 dark:text-white">OTD update</th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900 dark:text-white">Occupancy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {buses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                        No buses in database. Ensure OTD sync is running and Postgres has feed data.
                      </td>
                    </tr>
                  ) : (
                    fleetRows.map((bus) => {
                      const active = !isBusStale(bus);
                      const occPct = Math.min(100, Math.round((bus.occupancy / MAX_OCCUPANCY_PCT) * 100));
                      const etaLabel = formatEtaSeconds(bus.eta);
                      return (
                        <tr key={bus.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
                                <Bus className="w-5 h-5 text-green-600 dark:text-green-400" />
                              </div>
                              <span className="font-medium text-gray-900 dark:text-white">{bus.id}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-gray-600 dark:text-gray-300">{bus.routeId}</td>
                          <td className="px-6 py-4 text-gray-600 dark:text-gray-300 text-sm max-w-[220px]">
                            <div className="truncate font-medium text-gray-800 dark:text-gray-200">
                              {bus.nextStopName ?? '—'}
                            </div>
                            {etaLabel ? (
                              <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">{etaLabel}</div>
                            ) : null}
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-medium ${
                                active
                                  ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                              }`}
                            >
                              {active ? 'Active' : 'Stale / offline'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                            {formatRelativeTime(bus.lastUpdated)}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex-1 bg-gray-200 dark:bg-gray-600 rounded-full h-2 max-w-[120px]">
                                <div
                                  className="bg-green-600 h-2 rounded-full transition-[width] duration-300"
                                  style={{ width: `${occPct}%` }}
                                />
                              </div>
                              <span className="text-sm text-gray-600 dark:text-gray-300 font-medium whitespace-nowrap">
                                {bus.occupancy} / {MAX_OCCUPANCY_PCT}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'alerts' && (
          <div className="p-8">
            <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-6">Emergency alerts</h2>

            <div className="space-y-4">
              {alerts.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400">No alerts recorded yet.</p>
              ) : (
                alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-100 dark:border-gray-700 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-4 min-w-0">
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${getSeverityStyles(alert.severity)}`}
                        >
                          <AlertTriangle className="w-6 h-6" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="font-semibold text-gray-900 dark:text-white">{alert.busId}</span>
                            <span className="text-gray-500 dark:text-gray-400 text-sm">Route {alert.routeId}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-medium ${getSeverityStyles(alert.severity)}`}
                            >
                              {alert.severity}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                              {alert.status}
                            </span>
                          </div>
                          <p className="text-gray-600 dark:text-gray-300 break-words">{alert.message}</p>
                        </div>
                      </div>
                      <span className="text-sm text-gray-500 dark:text-gray-400 shrink-0">
                        {formatRelativeTime(alert.createdAt)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
