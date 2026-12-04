import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { useAuth, readApiError } from '../context/AuthContext';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:4000';

/** Setu web redirect: `?status=&id=&errorCode=` */
export default function EkycCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { applyAuthResponse } = useAuth();
  const [message, setMessage] = useState('Completing Aadhaar verification…');
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    const run = async () => {
      const status = params.get('status')?.trim() ?? '';
      const id = params.get('id')?.trim();
      const role = params.get('role')?.trim();
      const errorCode = params.get('errorCode')?.trim();

      if (errorCode) {
        setMessage(`Verification failed (${errorCode})`);
        toast.error(`Aadhaar verification error: ${errorCode}`);
        navigate('/', { replace: true });
        return;
      }

      if (!id) {
        setMessage('Missing verification id');
        toast.error('eKYC redirect was incomplete.');
        navigate('/', { replace: true });
        return;
      }

      if (!role || !['driver', 'passenger', 'authority'].includes(role)) {
        setMessage('Invalid role');
        toast.error('Invalid sign-in link.');
        navigate('/', { replace: true });
        return;
      }

      const st = status.toUpperCase();
      if (st === 'ERROR') {
        setMessage('Verification was not successful');
        toast.error('Aadhaar verification failed.');
        navigate('/', { replace: true });
        return;
      }

      try {
        const res = await fetch(`${API_BASE}/auth/ekyc/complete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ekycRequestId: id, role }),
        });
        if (!res.ok) {
          throw new Error(await readApiError(res));
        }
        const data = (await res.json()) as {
          accessToken: string;
          user: { id: string; role: string; aadhaarMasked: string; digilockerId?: string | null };
        };
        applyAuthResponse(data);
        toast.success('Signed in with Aadhaar verification');
        navigate(`/${role}`, { replace: true });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Sign-in failed';
        setMessage(msg);
        toast.error(msg);
        navigate('/', { replace: true });
      }
    };

    void run();
  }, [applyAuthResponse, navigate, params]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <p className="text-gray-600 dark:text-gray-400">{message}</p>
    </div>
  );
}
