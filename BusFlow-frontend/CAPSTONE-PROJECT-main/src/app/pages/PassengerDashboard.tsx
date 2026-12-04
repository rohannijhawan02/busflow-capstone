import { useEffect, useState } from 'react';
import { Search, Bus, ChevronRight, ArrowLeft, LogOut, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

interface BusInfo {
  id: string;
  routeId: string;
  lat: number;
  lng: number;
  eta: number;
  occupancy: number;
  lastUpdated: string;
}

interface StopOption {
  id: string;
  name: string;
  routeCode: string;
  lat: number;
  lng: number;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:4000';
const asArray = <T,>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

export default function PassengerDashboard() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [filteredBuses, setFilteredBuses] = useState<BusInfo[]>([]);
  const [sourceSuggestions, setSourceSuggestions] = useState<StopOption[]>([]);
  const [destinationSuggestions, setDestinationSuggestions] = useState<StopOption[]>([]);
  const [selectedSourceStopId, setSelectedSourceStopId] = useState<string>('');
  const [selectedDestinationStopId, setSelectedDestinationStopId] = useState<string>('');
  const [showSourceSuggestions, setShowSourceSuggestions] = useState(false);
  const [showDestinationSuggestions, setShowDestinationSuggestions] = useState(false);
  const [busNumberQuery, setBusNumberQuery] = useState('');

  useEffect(() => {
    void fetch(`${API_BASE}/buses`)
      .then((res) => res.json())
      .then((data: unknown) => {
        const buses = asArray<BusInfo>(data);
        setFilteredBuses(buses);
        if (!Array.isArray(data)) {
          toast.error('Live bus API returned an invalid response');
        }
      })
      .catch(() => {
        setFilteredBuses([]);
        toast.error('Failed to load live buses');
      });
  }, []);

  const getOccupancyColor = (occupancy: number) => {
    if (occupancy < 35) {
      return 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300';
    }
    if (occupancy < 70) {
      return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300';
    }
    return 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300';
  };

  const toEtaText = (etaSeconds: number) => {
    if (etaSeconds <= 0) return 'N/A';
    return `${Math.max(1, Math.round(etaSeconds / 60))} min`;
  };

  const handleBusSelect = (busId: string) => {
    navigate(`/passenger/track/${busId}`);
  };

  const handleSearch = async () => {
    if (!selectedSourceStopId || !selectedDestinationStopId) {
      toast.error('Please select both source and destination from OTD stops');
      return;
    }
    try {
      const res = await fetch(
        `${API_BASE}/route/buses?sourceStopId=${encodeURIComponent(selectedSourceStopId)}&destinationStopId=${encodeURIComponent(selectedDestinationStopId)}`,
      );
      const data = (await res.json()) as unknown;
      const buses = asArray<BusInfo>(data);
      setFilteredBuses(buses);
      if (!Array.isArray(data)) {
        toast.error('Bus search API returned an invalid response');
        return;
      }
      toast.success(`Found ${buses.length} matching live buses`);
    } catch {
      setFilteredBuses([]);
      toast.error('Unable to filter buses right now');
    }
  };

  const handleSignOut = () => {
    logout();
    toast.success('Signed out successfully!');
    setTimeout(() => navigate('/'), 500);
  };

  const handleSourceChange = async (value: string) => {
    setSource(value);
    setSelectedSourceStopId('');
    if (value.length < 2) {
      setShowSourceSuggestions(false);
      return;
    }
    const res = await fetch(`${API_BASE}/route/stops?query=${encodeURIComponent(value)}`);
    const stops = asArray<StopOption>(await res.json());
    setSourceSuggestions(stops);
    setShowSourceSuggestions(true);
  };

  const handleDestinationChange = async (value: string) => {
    setDestination(value);
    setSelectedDestinationStopId('');
    if (value.length < 2) {
      setShowDestinationSuggestions(false);
      return;
    }
    const res = await fetch(`${API_BASE}/route/stops?query=${encodeURIComponent(value)}`);
    const stops = asArray<StopOption>(await res.json());
    setDestinationSuggestions(stops);
    setShowDestinationSuggestions(true);
  };

  const selectSourceSuggestion = (stop: StopOption) => {
    setSource(stop.name);
    setSelectedSourceStopId(stop.id);
    setShowSourceSuggestions(false);
  };

  const selectDestinationSuggestion = (stop: StopOption) => {
    setDestination(stop.name);
    setSelectedDestinationStopId(stop.id);
    setShowDestinationSuggestions(false);
  };

  const visibleBuses = filteredBuses.filter((bus) =>
    bus.id.toLowerCase().includes(busNumberQuery.trim().toLowerCase()),
  );

  return (
    <div className="h-screen flex flex-col bg-[radial-gradient(circle_at_top_left,#dbeafe_0%,#eff6ff_38%,#f8fafc_100%)] dark:bg-[radial-gradient(circle_at_top_left,#111827_0%,#0b1220_58%,#030712_100%)]">
      {/* Header */}
      <div className="premium-glass border-b border-gray-200/70 dark:border-gray-800 px-4 sm:px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/')} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
            <Bus className="w-7 h-7 text-blue-600 dark:text-blue-500" />
            <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Find Your Bus</h1>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <button
              onClick={handleSignOut}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 rounded-lg transition-colors border border-gray-200/80 dark:border-gray-700"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6">
        <div className="max-w-3xl mx-auto">
          {/* Search Section - Centered */}
          <div className="relative mb-8">
            <div className="premium-glass premium-ring rounded-xl border border-gray-300/70 dark:border-gray-700 p-4 sm:p-5">
              {/* Source Input */}
              <div className="relative mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Source Stop (OTD)
                </label>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2">
                    <MapPin className="w-5 h-5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    placeholder="Type OTD source stop name"
                    value={source}
                    onChange={(e) => void handleSourceChange(e.target.value)}
                    onBlur={() => setTimeout(() => setShowSourceSuggestions(false), 200)}
                    className="w-full pl-10 pr-4 py-3 outline-none text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 bg-white/80 dark:bg-gray-900/80 border border-gray-200 dark:border-gray-700 rounded-lg focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 transition-all"
                    onKeyDown={(e) => e.key === 'Enter' && void handleSearch()}
                  />
                  {showSourceSuggestions && sourceSuggestions.length > 0 && (
                    <div className="absolute z-20 mt-1 w-full bg-white/95 dark:bg-gray-800/95 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 max-h-48 overflow-y-auto backdrop-blur">
                      {sourceSuggestions.map((stop) => (
                        <div
                          key={stop.id}
                          className="flex items-center gap-2 px-4 py-2.5 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                          onClick={() => selectSourceSuggestion(stop)}
                        >
                          <MapPin className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                          <span className="text-gray-900 dark:text-white">
                            {stop.name} <span className="text-xs text-gray-500">({stop.routeCode})</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Destination Input */}
              <div className="relative mb-5">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Destination Stop (OTD)
                </label>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2">
                    <MapPin className="w-5 h-5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    placeholder="Type OTD destination stop name"
                    value={destination}
                    onChange={(e) => void handleDestinationChange(e.target.value)}
                    onBlur={() => setTimeout(() => setShowDestinationSuggestions(false), 200)}
                    className="w-full pl-10 pr-4 py-3 outline-none text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 bg-white/80 dark:bg-gray-900/80 border border-gray-200 dark:border-gray-700 rounded-lg focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 transition-all"
                    onKeyDown={(e) => e.key === 'Enter' && void handleSearch()}
                  />
                  {showDestinationSuggestions && destinationSuggestions.length > 0 && (
                    <div className="absolute z-20 mt-1 w-full bg-white/95 dark:bg-gray-800/95 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 max-h-48 overflow-y-auto backdrop-blur">
                      {destinationSuggestions.map((stop) => (
                        <div
                          key={stop.id}
                          className="flex items-center gap-2 px-4 py-2.5 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                          onClick={() => selectDestinationSuggestion(stop)}
                        >
                          <MapPin className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                          <span className="text-gray-900 dark:text-white">
                            {stop.name} <span className="text-xs text-gray-500">({stop.routeCode})</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Search Button */}
              <button
                onClick={() => void handleSearch()}
                className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg font-medium transition-colors shadow-lg shadow-blue-600/20 hover:shadow-blue-700/30 flex items-center justify-center gap-2"
              >
                <Search className="w-5 h-5" />
                Search Live OTD Buses
              </button>
            </div>
          </div>

          {/* Available Buses Section */}
          <div>
            <div className="flex flex-col gap-3 mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Available Buses</h2>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2">
                  <Search className="w-4 h-4 text-gray-400" />
                </div>
                <input
                  type="text"
                  value={busNumberQuery}
                  onChange={(e) => setBusNumberQuery(e.target.value)}
                  placeholder="Search by bus number (e.g. DL51EV9984)"
                  className="w-full pl-9 pr-4 py-2.5 outline-none text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 bg-white/80 dark:bg-gray-900/80 border border-gray-200 dark:border-gray-700 rounded-lg focus:border-blue-500 dark:focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900 transition-all"
                />
              </div>
            </div>

            <div className="space-y-3">
              {visibleBuses.map((bus) => (
                <div
                  key={bus.id}
                  onClick={() => handleBusSelect(bus.id)}
                  className="premium-glass premium-ring border border-gray-200/80 dark:border-gray-700 rounded-xl p-4 hover:border-blue-400 dark:hover:border-blue-600 hover:shadow-lg transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-xl flex items-center justify-center flex-shrink-0">
                        <Bus className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <div className="font-semibold text-gray-900 dark:text-white">{bus.id}</div>
                        <div className="text-sm text-gray-600 dark:text-gray-400">Route {bus.routeId}</div>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-gray-400 dark:text-gray-500 flex-shrink-0" />
                  </div>

                  <div className="flex flex-wrap items-center gap-4 sm:gap-6 mt-3 pt-3 border-t border-gray-100 dark:border-gray-700">
                    <div className="text-sm">
                      <span className="text-gray-600 dark:text-gray-400">Last Update:</span>{' '}
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {new Date(bus.lastUpdated).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="text-sm">
                      <span className="text-gray-600 dark:text-gray-400">ETA:</span>{' '}
                      <span className="font-semibold text-blue-600 dark:text-blue-400">{toEtaText(bus.eta)}</span>
                    </div>
                    <span className={`ml-auto px-3 py-1 rounded-full text-xs font-medium ${getOccupancyColor(bus.occupancy)}`}>
                      {bus.occupancy}% Occupancy
                    </span>
                  </div>
                </div>
              ))}
              {visibleBuses.length === 0 && (
                <div className="premium-glass premium-ring border border-gray-200/80 dark:border-gray-700 rounded-xl p-4 text-sm text-gray-600 dark:text-gray-300">
                  No buses match this bus number.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
