import { useEffect, useMemo, useState } from 'react';
import { Bus, Users, AlertTriangle, ChevronDown, Plus, Minus, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router';
import { io, Socket } from 'socket.io-client';
import MapboxView from '../components/MapboxView';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

interface LiveBusData {
  id: string;
  routeId: string;
  lat: number;
  lng: number;
  eta: number;
  occupancy: number;
  lastUpdated: string;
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
const MAX_CAPACITY = 50;
/** Opens the device dialer on tap (must run in the click handler, not after `await`). */
const IMMEDIATE_EMERGENCY_TEL =
  (import.meta.env.VITE_EMERGENCY_TEL as string | undefined)?.trim() || '112';

function emergencyTelHref(display: string): string {
  const t = display.trim();
  if (!t) return 'tel:112';
  if (t.startsWith('+')) {
    const rest = t.slice(1).replace(/\D/g, '');
    return rest ? `tel:+${rest}` : 'tel:112';
  }
  const digits = t.replace(/\D/g, '');
  return `tel:${digits || '112'}`;
}

export default function DriverDashboard() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [buses, setBuses] = useState<LiveBusData[]>([]);
  const [selectedBusId, setSelectedBusId] = useState<string>('');
  const [routeStops, setRouteStops] = useState<RouteStopPoint[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  /** Shown in manual tel: links; updated from API `suggestedDial` after each alert. */
  const [manualDialPrimary, setManualDialPrimary] = useState('112');

  const selectedBus = useMemo(
    () => buses.find((bus) => bus.id === selectedBusId) ?? null,
    [buses, selectedBusId],
  );

  useEffect(() => {
    let mounted = true;
    let codesWithStops = new Set<string>();

    const loadCodesWithStops = async () => {
      try {
        const res = await fetch(`${API_BASE}/route/codes-with-stops`);
        if (!res.ok) return;
        const codes = (await res.json()) as string[];
        if (Array.isArray(codes)) {
          codesWithStops = new Set(codes.map(String));
        }
      } catch {
        /* optional enrichment */
      }
    };

    const pickDefaultBusId = (data: LiveBusData[], current: string) => {
      if (current && data.some((b) => b.id === current)) return current;
      const withStops = data.find((b) => codesWithStops.has(String(b.routeId)));
      return withStops?.id || data[0]?.id || '';
    };

    const loadBuses = async () => {
      try {
        const res = await fetch(`${API_BASE}/buses`);
        if (!res.ok) throw new Error('Failed to load buses');
        const data = (await res.json()) as LiveBusData[];
        if (!mounted || !Array.isArray(data)) return;
        setBuses(data);
        setSelectedBusId((current) => pickDefaultBusId(data, current));
      } catch {
        toast.error('Failed to load live buses');
      }
    };

    void (async () => {
      await loadCodesWithStops();
      await loadBuses();
    })();
    const poll = setInterval(() => void loadBuses(), 8000);

    const socket: Socket = io(API_BASE, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    socket.on('connect', () => setIsLiveConnected(true));
    socket.on('disconnect', () => setIsLiveConnected(false));
    socket.on('connect_error', () => setIsLiveConnected(false));
    socket.on('bus:update', (incoming: LiveBusData) => {
      setBuses((prev) => {
        const idx = prev.findIndex((b) => b.id === incoming.id);
        if (idx === -1) return [incoming, ...prev];
        const copy = [...prev];
        copy[idx] = incoming;
        return copy;
      });
    });

    return () => {
      mounted = false;
      clearInterval(poll);
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!selectedBus?.routeId) {
      setRouteStops([]);
      return;
    }
    let cancelled = false;
    const loadStops = async () => {
      try {
        const res = await fetch(
          `${API_BASE}/route/stops/by-route?routeCode=${encodeURIComponent(selectedBus.routeId)}`,
        );
        if (!res.ok) throw new Error('Failed to load route stops');
        const data = (await res.json()) as RouteStopPoint[];
        if (!cancelled && Array.isArray(data)) setRouteStops(data);
      } catch {
        if (!cancelled) setRouteStops([]);
      }
    };
    void loadStops();
    return () => {
      cancelled = true;
    };
  }, [selectedBus?.routeId]);

  const getOccupancyStatus = () => {
    const current = selectedBus?.occupancy ?? 0;
    const percentage = (current / MAX_CAPACITY) * 100;
    if (percentage < 40) return { label: 'Low', color: 'text-green-600 bg-green-100 dark:bg-green-900 dark:text-green-300' };
    if (percentage < 75) return { label: 'Medium', color: 'text-yellow-600 bg-yellow-100 dark:bg-yellow-900 dark:text-yellow-300' };
    return { label: 'High', color: 'text-red-600 bg-red-100 dark:bg-red-900 dark:text-red-300' };
  };

  const status = getOccupancyStatus();

  const handleEmergency = () => {
    if (!selectedBus) return;
    window.location.href = emergencyTelHref(IMMEDIATE_EMERGENCY_TEL);

    void (async () => {
      try {
        const res = await fetch(`${API_BASE}/emergency/alerts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            busId: selectedBus.id,
            message: `Driver pressed emergency alert on bus ${selectedBus.id}`,
          }),
        });
        if (!res.ok) {
          throw new Error('Failed emergency API');
        }
        const data = (await res.json()) as {
          id: string;
          suggestedDial?: string;
          mapsUrl?: string;
          notifications?: {
            sms: { attempted: boolean; sent: boolean; error?: string };
            voice: { attempted: boolean; sent: boolean; error?: string };
          };
        };

        const dial = data.suggestedDial ?? '112';
        const trimmedDial = dial.trim();
        if (/^\+?\d/.test(trimmedDial)) {
          setManualDialPrimary(trimmedDial);
        }

        if (data.notifications?.voice?.attempted && data.notifications.voice.sent) {
          toast.success('Emergency logged. Control room is being called (server).', { duration: 7000 });
        } else if (!data.notifications?.voice?.attempted) {
          toast.success('Emergency logged.', { duration: 4000 });
        } else {
          toast.warning(
            `Emergency logged, but server voice failed: ${data.notifications?.voice?.error ?? 'check Twilio'}`,
          );
        }

        if (data.notifications?.sms?.attempted && data.notifications.sms.sent) {
          toast.message('Control room SMS sent.');
        } else if (data.notifications?.sms?.attempted && !data.notifications.sms.sent) {
          toast.warning(`SMS to control room failed: ${data.notifications.sms.error ?? 'check Twilio env'}`);
        }
      } catch {
        toast.error('Failed to log emergency alert (call may still be in progress)');
      }
    })();
  };

  const updateOccupancy = async (delta: number) => {
    if (!selectedBus) return;
    const next = Math.max(0, Math.min(MAX_CAPACITY, Math.round(selectedBus.occupancy + delta)));
    if (next === selectedBus.occupancy) return;
    try {
      const res = await fetch(`${API_BASE}/telemetry/occupancy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          busId: selectedBus.id,
          peopleIn: delta > 0 ? delta : 0,
          peopleOut: delta < 0 ? Math.abs(delta) : 0,
          source: 'driver-dashboard',
        }),
      });
      if (!res.ok) throw new Error('Failed occupancy update');
      const updated = (await res.json()) as LiveBusData;
      setBuses((prev) => prev.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)));
    } catch {
      toast.error('Failed to update passenger count');
    }
  };

  const handleSignOut = () => {
    logout();
    toast.success('Signed out successfully!');
    setTimeout(() => navigate('/'), 500);
  };

  const handleBusSelect = (bus: LiveBusData) => {
    setSelectedBusId(bus.id);
    setIsDropdownOpen(false);
    toast.success(`Switched to ${bus.id}`);
  };

  const nearestStopIndex = useMemo(() => {
    if (!selectedBus || routeStops.length === 0) return -1;
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < routeStops.length; i++) {
      const s = routeStops[i];
      const d2 = (s.lat - selectedBus.lat) ** 2 + (s.lng - selectedBus.lng) ** 2;
      if (d2 < bestDist) {
        bestDist = d2;
        bestIdx = i;
      }
    }
    return bestIdx;
  }, [selectedBus, routeStops]);

  if (!selectedBus) {
    return (
      <div className="h-screen flex items-center justify-center bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300">
        Loading live driver dashboard...
      </div>
    );
  }

  // Prepare markers for map
  const markers = [
    {
      id: 'bus',
      lat: selectedBus.lat,
      lng: selectedBus.lng,
      type: 'bus' as const,
      label: selectedBus.id,
      info: `Route ${selectedBus.routeId}`,
    },
    ...routeStops.map((stop, index) => ({
      id: `stop-${index}`,
      lat: stop.lat,
      lng: stop.lng,
      type: 'stop' as const,
      label: stop.name,
      info: `Stop ${index + 1}`,
    })),
  ];

  return (
    <div className="h-screen flex flex-col bg-white dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Bus className="w-7 h-7 text-green-600 dark:text-green-500" />
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white">BusFlow Driver</h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            <div className={`w-2 h-2 rounded-full ${isLiveConnected ? 'bg-green-500 animate-pulse' : 'bg-yellow-500'}`}></div>
            {isLiveConnected ? 'Live' : 'Syncing'}
          </div>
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

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Map Section */}
        <div className="flex-1 relative">
          <MapboxView
            markers={markers}
            polyline={routeStops}
            center={{ lat: selectedBus.lat, lng: selectedBus.lng }}
            className="h-full w-full"
            followCenter={false}
          />
        </div>

        {/* Right Panel */}
        <div className="w-96 bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-800 p-6 overflow-y-auto">
          {/* Bus Selector */}
          <div className="mb-6">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">Bus</label>
            <div className="relative">
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-xl px-4 py-3 flex items-center justify-between hover:border-gray-400 dark:hover:border-gray-600 transition-colors"
              >
                <span className="font-medium text-gray-900 dark:text-white">{selectedBus.id}</span>
                <ChevronDown className={`w-5 h-5 text-gray-400 dark:text-gray-500 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
              </button>
              
              {/* Dropdown Menu */}
              {isDropdownOpen && (
                <div className="absolute top-full mt-2 w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg overflow-hidden z-50">
                  {buses.map((bus) => (
                    <button
                      key={bus.id}
                      onClick={() => handleBusSelect(bus)}
                      className={`w-full px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors ${
                        selectedBusId === bus.id ? 'bg-green-50 dark:bg-green-900/20' : ''
                      }`}
                    >
                      <div className="font-medium text-gray-900 dark:text-white">{bus.id}</div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">Route {bus.routeId}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Route Details */}
          <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 mb-6">
            <h3 className="font-semibold text-gray-900 dark:text-white mb-3">Route Details</h3>
            <div className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Route {selectedBus.routeId}
            </div>
            <div className="space-y-2">
              {routeStops.length === 0 && (
                <div className="text-sm text-amber-700 dark:text-amber-300 space-y-1">
                  <p>No GTFS stop list for route {selectedBus?.routeId} yet.</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    This live OTD route ID is not in the static stop feed. Pick another bus from the
                    dropdown — buses on routes like 616 / 1743 / 1796 usually have a full stop list.
                  </p>
                </div>
              )}
              {routeStops.map((stop, index) => (
                <div
                  key={stop.id}
                  className={`flex items-center gap-3 p-2 rounded-lg transition-colors ${
                    index === nearestStopIndex ? 'bg-green-100 dark:bg-green-900/30' : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                >
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold ${
                    index === nearestStopIndex ? 'bg-green-600 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                  }`}>
                    {index + 1}
                  </div>
                  <span className={`text-sm ${index === nearestStopIndex ? 'font-semibold text-gray-900 dark:text-white' : 'text-gray-700 dark:text-gray-400'}`}>
                    {stop.name}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Passenger Count Card */}
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 mb-6 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <Users className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              <h3 className="font-semibold text-gray-900 dark:text-white">Passenger Count</h3>
            </div>
            
            <div className="text-center mb-4">
              <div className="text-4xl font-bold text-gray-900 dark:text-white mb-1">
                {Math.round(selectedBus.occupancy)} / {MAX_CAPACITY}
              </div>
              <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${status.color}`}>
                {status.label}
              </span>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => void updateOccupancy(-1)}
                disabled={Math.round(selectedBus.occupancy) === 0}
                className="flex-1 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg py-3 flex items-center justify-center gap-2 font-medium text-gray-700 dark:text-gray-300 transition-colors"
              >
                <Minus className="w-5 h-5" />
                Remove
              </button>
              <button
                onClick={() => void updateOccupancy(1)}
                disabled={Math.round(selectedBus.occupancy) >= MAX_CAPACITY}
                className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg py-3 flex items-center justify-center gap-2 font-medium transition-colors"
              >
                <Plus className="w-5 h-5" />
                Add
              </button>
            </div>
          </div>

          {/* Emergency Alert Button */}
          <button
            onClick={handleEmergency}
            className="w-full bg-red-600 hover:bg-red-700 text-white rounded-xl py-4 flex items-center justify-center gap-2 font-semibold transition-colors shadow-lg"
          >
            <AlertTriangle className="w-5 h-5" />
            Emergency Alert
          </button>
          <div className="mt-2 flex gap-2">
            <a
              href={emergencyTelHref(manualDialPrimary)}
              className="flex-1 text-center rounded-lg border border-gray-200 dark:border-gray-600 py-2.5 text-sm font-medium text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50"
            >
              Call {manualDialPrimary.replace(/\s/g, '') || '112'}
            </a>
            <a
              href="tel:100"
              className="flex-1 text-center rounded-lg border border-gray-200 dark:border-gray-600 py-2.5 text-sm font-medium text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50"
            >
              Call 100
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}