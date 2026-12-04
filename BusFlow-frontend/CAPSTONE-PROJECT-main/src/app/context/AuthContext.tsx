import { createContext, useContext, useState, ReactNode, useCallback } from 'react';

type UserRole = 'driver' | 'passenger' | 'authority' | null;

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:4000';

export interface AuthUser {
  id: string;
  role: Exclude<UserRole, null>;
  aadhaarMasked: string;
  digilockerId?: string | null;
}

interface AuthContextType {
  isAuthenticated: boolean;
  userRole: UserRole;
  token: string | null;
  user: AuthUser | null;
  login: (aadhaarId: string, password: string, role: Exclude<UserRole, null>) => Promise<boolean>;
  register: (aadhaarId: string, password: string, role: Exclude<UserRole, null>) => Promise<boolean>;
  /** Apply backend /auth/login | register | digilocker/complete JSON in one step */
  applyAuthResponse: (data: {
    accessToken: string;
    user: { id: string; role: string; aadhaarMasked: string; digilockerId?: string | null };
  }) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = 'authToken';
const USER_KEY = 'authUser';
const ROLE_KEY = 'userRole';
const AUTH_FLAG = 'isAuthenticated';

function parseStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    const u = JSON.parse(raw) as AuthUser;
    if (u?.id && u?.role && u?.aadhaarMasked) return u;
  } catch {
    /* ignore */
  }
  return null;
}

export async function readApiError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) return body.message[0] ?? `Error ${res.status}`;
    if (typeof body.message === 'string') return body.message;
  } catch {
    /* ignore */
  }
  return res.statusText || `Request failed (${res.status})`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<AuthUser | null>(() => parseStoredUser());
  const [userRole, setUserRole] = useState<UserRole>(() => {
    const r = localStorage.getItem(ROLE_KEY) as UserRole;
    return r || null;
  });
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return localStorage.getItem(AUTH_FLAG) === 'true' && !!localStorage.getItem(TOKEN_KEY);
  });

  const persistSession = useCallback((accessToken: string, profile: AuthUser) => {
    setToken(accessToken);
    setUser(profile);
    setUserRole(profile.role);
    setIsAuthenticated(true);
    localStorage.setItem(TOKEN_KEY, accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(profile));
    localStorage.setItem(ROLE_KEY, profile.role);
    localStorage.setItem(AUTH_FLAG, 'true');
  }, []);

  const applyAuthResponse = useCallback(
    (data: {
      accessToken: string;
      user: { id: string; role: string; aadhaarMasked: string; digilockerId?: string | null };
    }) => {
      const profile: AuthUser = {
        id: data.user.id,
        role: data.user.role as AuthUser['role'],
        aadhaarMasked: data.user.aadhaarMasked,
        digilockerId: data.user.digilockerId ?? undefined,
      };
      persistSession(data.accessToken, profile);
    },
    [persistSession],
  );

  const login = async (
    aadhaarId: string,
    password: string,
    role: Exclude<UserRole, null>,
  ): Promise<boolean> => {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aadhaarId: aadhaarId.trim(), password, role }),
    });
    if (!res.ok) {
      throw new Error(await readApiError(res));
    }
    const data = (await res.json()) as {
      accessToken: string;
      user: { id: string; role: string; aadhaarMasked: string; digilockerId?: string | null };
    };
    applyAuthResponse(data);
    return true;
  };

  const register = async (
    aadhaarId: string,
    password: string,
    role: Exclude<UserRole, null>,
  ): Promise<boolean> => {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aadhaarId: aadhaarId.trim(), password, role }),
    });
    if (!res.ok) {
      throw new Error(await readApiError(res));
    }
    const data = (await res.json()) as {
      accessToken: string;
      user: { id: string; role: string; aadhaarMasked: string; digilockerId?: string | null };
    };
    applyAuthResponse(data);
    return true;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setUserRole(null);
    setIsAuthenticated(false);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(AUTH_FLAG);
  };

  return (
    <AuthContext.Provider
      value={{ isAuthenticated, userRole, token, user, login, register, applyAuthResponse, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
