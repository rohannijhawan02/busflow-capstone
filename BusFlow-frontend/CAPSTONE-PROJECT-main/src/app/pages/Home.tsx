import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Bus, Users, Building2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth, readApiError } from '../context/AuthContext';
import ThemeToggle from '../components/ThemeToggle';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:4000';

type UserRole = 'driver' | 'passenger' | 'authority';

interface AuthConfigResponse {
  aadhaarProvider: 'local' | 'digilocker_setu' | 'setu_ekyc';
  digilockerConfigured: boolean;
  localLoginEnabled: boolean;
  digilockerLoginEnabled: boolean;
  ekycLoginEnabled: boolean;
}

export default function Home() {
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [aadhaarId, setAadhaarId] = useState('');
  const [password, setPassword] = useState('');
  const [authConfig, setAuthConfig] = useState<AuthConfigResponse | null>(null);

  useEffect(() => {
    if (!showLoginModal) return;
    void fetch(`${API_BASE}/auth/config`)
      .then((r) => r.json())
      .then((data: AuthConfigResponse) => setAuthConfig(data))
      .catch(() => setAuthConfig(null));
  }, [showLoginModal]);

  const handleCardClick = (role: UserRole) => {
    setSelectedRole(role);
    setShowLoginModal(true);
    setAuthMode('login');
    setAadhaarId('');
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedRole) return;

    try {
      if (aadhaarId.replace(/\D/g, '').length !== 12) {
        toast.error('Aadhaar must be 12 digits');
        return;
      }
      if (authMode === 'login') {
        await login(aadhaarId, password, selectedRole);
      } else {
        if (password.length < 8) {
          toast.error('Password must be at least 8 characters');
          return;
        }
        await register(aadhaarId, password, selectedRole);
      }
      toast.success(`Welcome, ${selectedRole}!`);
      setShowLoginModal(false);
      navigate(`/${selectedRole}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    }
  };

  const getDemoAadhaar = (role: UserRole) => {
    const ids = {
      driver: '499118665019',
      passenger: '234123412346',
      authority: '200000000009',
    };
    return ids[role];
  };

  const startDigilocker = async () => {
    if (!selectedRole) return;
    try {
      const res = await fetch(`${API_BASE}/auth/digilocker/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: selectedRole }),
      });
      if (!res.ok) {
        throw new Error(await readApiError(res));
      }
      const data = (await res.json()) as { url: string };
      if (!data.url) {
        throw new Error('No redirect URL from DigiLocker service');
      }
      window.location.href = data.url;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not start DigiLocker');
    }
  };

  const startSetuEkyc = async () => {
    if (!selectedRole) return;
    try {
      const res = await fetch(`${API_BASE}/auth/ekyc/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: selectedRole }),
      });
      if (!res.ok) {
        throw new Error(await readApiError(res));
      }
      const data = (await res.json()) as { url: string };
      if (!data.url) {
        throw new Error('No verification URL from eKYC service');
      }
      window.location.href = data.url;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not start Aadhaar verification');
    }
  };

  const digilockerMisconfigured =
    authConfig?.aadhaarProvider === 'digilocker_setu' && !authConfig.digilockerConfigured;
  const ekycMisconfigured =
    authConfig?.aadhaarProvider === 'setu_ekyc' && !authConfig.digilockerConfigured;
  const showDigiButton = authConfig?.digilockerLoginEnabled === true;
  const showEkycButton = authConfig?.ekycLoginEnabled === true;
  const showLocalForm = authConfig?.localLoginEnabled === true;

  const setuPortalLine = showEkycButton
    ? 'Complete Setu web eKYC (Aadhaar OTP / flow as enabled on your product instance).'
    : showDigiButton
      ? 'Sign in with DigiLocker using the OTP sent to your Aadhaar-linked mobile (via UIDAI / MeitY).'
      : 'Use your 12-digit Aadhaar and password (development / self-hosted).';

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_20%_20%,#dbeafe_0%,#eff6ff_28%,#f0fdf4_68%,#f8fafc_100%)] dark:bg-[radial-gradient(circle_at_20%_20%,#0f172a_0%,#111827_35%,#0b1220_100%)] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-12 h-56 w-56 rounded-full bg-emerald-400/20 blur-3xl dark:bg-emerald-500/15" />
        <div className="absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-blue-400/20 blur-3xl dark:bg-blue-500/15" />
      </div>
      {/* Theme Toggle */}
      <div className="absolute top-6 right-6">
        <ThemeToggle />
      </div>

      <div className="max-w-5xl w-full relative z-10">
        <div className="text-center mb-12">
          <div className="flex items-center justify-center mb-4">
            <div className="premium-glass premium-ring w-20 h-20 rounded-2xl flex items-center justify-center">
              <Bus className="w-10 h-10 text-green-600 dark:text-green-400" />
            </div>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-gray-900 dark:text-white mb-2 tracking-tight">BusFlow</h1>
          <p className="text-lg text-gray-600 dark:text-gray-300">Smart Bus Monitoring System</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Driver Card */}
          <div
            onClick={() => handleCardClick('driver')}
            className="premium-glass premium-ring rounded-2xl p-8 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl cursor-pointer flex flex-col h-[280px]"
          >
            <div className="bg-green-100/90 dark:bg-green-900/70 w-16 h-16 rounded-xl flex items-center justify-center mb-4 shadow-sm">
              <Bus className="w-8 h-8 text-green-600 dark:text-green-400" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Driver</h2>
            <p className="text-gray-600 dark:text-gray-400 flex-1">Manage your route, track passengers, and report incidents</p>
            <div className="mt-4 text-sm text-gray-500 dark:text-gray-500">Click to login</div>
          </div>

          {/* Passenger Card */}
          <div
            onClick={() => handleCardClick('passenger')}
            className="premium-glass premium-ring rounded-2xl p-8 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl cursor-pointer flex flex-col h-[280px]"
          >
            <div className="bg-blue-100/90 dark:bg-blue-900/70 w-16 h-16 rounded-xl flex items-center justify-center mb-4 shadow-sm">
              <Users className="w-8 h-8 text-blue-600 dark:text-blue-400" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Passenger</h2>
            <p className="text-gray-600 dark:text-gray-400 flex-1">Track live buses, view ETAs, and plan your journey</p>
            <div className="mt-4 text-sm text-gray-500 dark:text-gray-500">Click to login</div>
          </div>

          {/* Authority Card */}
          <div
            onClick={() => handleCardClick('authority')}
            className="premium-glass premium-ring rounded-2xl p-8 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl cursor-pointer flex flex-col h-[280px]"
          >
            <div className="bg-gray-100/90 dark:bg-gray-700/80 w-16 h-16 rounded-xl flex items-center justify-center mb-4 shadow-sm">
              <Building2 className="w-8 h-8 text-gray-700 dark:text-gray-300" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Authority</h2>
            <p className="text-gray-600 dark:text-gray-400 flex-1">Monitor fleet, analyze data, and manage operations</p>
            <div className="mt-4 text-sm text-gray-500 dark:text-gray-500">Click to login</div>
          </div>
        </div>
      </div>

      {/* Login / Register Modal */}
      {showLoginModal && selectedRole && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="premium-glass premium-ring rounded-2xl shadow-2xl max-w-md w-full p-8 relative">
            <button
              type="button"
              onClick={() => setShowLoginModal(false)}
              className="absolute top-4 right-4 p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
            </button>

            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                {selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1)} portal
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">{setuPortalLine}</p>
            </div>

            {ekycMisconfigured && (
              <div className="mb-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-900/25 text-amber-900 dark:text-amber-200 text-sm">
                Backend is set to <code className="font-mono">AADHAAR_PROVIDER=setu_ekyc</code> but Setu credentials are
                missing. Add SETU_CLIENT_ID, SETU_CLIENT_SECRET, SETU_PRODUCT_INSTANCE_ID, and FRONTEND_URL in{' '}
                <code className="font-mono">backend/.env</code>. Optional: SETU_EKYC_WEBHOOK_URL for server webhooks.
              </div>
            )}

            {digilockerMisconfigured && (
              <div className="mb-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-900/25 text-amber-900 dark:text-amber-200 text-sm">
                Backend is set to <code className="font-mono">AADHAAR_PROVIDER=digilocker_setu</code> but Setu
                credentials are missing. Add SETU_CLIENT_ID, SETU_CLIENT_SECRET, SETU_PRODUCT_INSTANCE_ID, and FRONTEND_URL
                in <code className="font-mono">backend/.env</code>.
              </div>
            )}

            {!authConfig && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 text-center">Loading sign-in options…</p>
            )}

            {showEkycButton && (
              <div className="mb-6 space-y-3">
                <button
                  type="button"
                  onClick={() => void startSetuEkyc()}
                  className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-semibold py-3 rounded-xl transition-colors shadow-lg"
                >
                  Continue with Aadhaar verification (eKYC)
                </button>
                <p className="text-xs text-center text-gray-500 dark:text-gray-400">
                  You will leave this app to complete verification on Setu&apos;s hosted eKYC page (product instance must
                  have eKYC enabled).
                </p>
              </div>
            )}

            {showDigiButton && (
              <div className="mb-6 space-y-3">
                <button
                  type="button"
                  onClick={() => void startDigilocker()}
                  className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-semibold py-3 rounded-xl transition-colors shadow-lg"
                >
                  Continue with DigiLocker
                </button>
                <p className="text-xs text-center text-gray-500 dark:text-gray-400">
                  You will leave this app to complete Aadhaar OTP on the official DigiLocker journey (via Setu).
                </p>
              </div>
            )}

            {authConfig && !showDigiButton && !showEkycButton && !showLocalForm && (
              <p className="text-sm text-center text-amber-700 dark:text-amber-300 mb-4">
                No sign-in method is available. For Setu DigiLocker use{' '}
                <code className="font-mono">AADHAAR_PROVIDER=digilocker_setu</code>; for Setu eKYC use{' '}
                <code className="font-mono">AADHAAR_PROVIDER=setu_ekyc</code>; for local dev use{' '}
                <code className="font-mono">AADHAAR_PROVIDER=local</code> in backend <code className="font-mono">.env</code>.
              </p>
            )}

            {showLocalForm && (
              <>
            <div className="flex rounded-xl bg-gray-100 dark:bg-gray-800 p-1 mb-6">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                  authMode === 'login'
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                    : 'text-gray-600 dark:text-gray-400'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('register')}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                  authMode === 'register'
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm'
                    : 'text-gray-600 dark:text-gray-400'
                }`}
              >
                Register
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Aadhaar number
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="username"
                  value={aadhaarId}
                  onChange={(e) => setAadhaarId(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  className="w-full px-4 py-3 border border-gray-300/70 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-green-500/60 dark:focus:ring-green-400/40 focus:border-transparent outline-none bg-white/90 dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm tracking-widest"
                  placeholder="12-digit Aadhaar"
                  required
                  maxLength={12}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Password
                </label>
                <input
                  type="password"
                  autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300/70 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-green-500/60 dark:focus:ring-green-400/40 focus:border-transparent outline-none bg-white/90 dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm"
                  placeholder={authMode === 'register' ? 'At least 8 characters' : 'Your password'}
                  required
                  minLength={authMode === 'register' ? 8 : 1}
                />
              </div>

              <button
                type="submit"
                className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-semibold py-3 rounded-xl transition-colors shadow-lg shadow-green-600/25"
              >
                {authMode === 'login' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
              <p className="text-sm font-medium text-blue-900 dark:text-blue-300 mb-2">Local dev seed (valid checksum only)</p>
              <p className="text-xs text-blue-700 dark:text-blue-400 font-mono">Aadhaar: {getDemoAadhaar(selectedRole)}</p>
              <p className="text-xs text-blue-700 dark:text-blue-400">
                Password:{' '}
                {selectedRole === 'driver'
                  ? 'driver123'
                  : selectedRole === 'passenger'
                    ? 'passenger123'
                    : 'authority123'}
              </p>
              <p className="text-xs text-blue-600/90 dark:text-blue-500/90 mt-2">
                Run <code className="bg-blue-100/80 dark:bg-blue-950/50 px-1 rounded">npx prisma db push</code> then{' '}
                <code className="bg-blue-100/80 dark:bg-blue-950/50 px-1 rounded">npx ts-node prisma/seed.ts</code> in
                backend if these fail.
              </p>
            </div>
            </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
