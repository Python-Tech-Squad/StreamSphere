'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'motion/react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, setToken } from '@/lib/client';
import { googleIdToken, isFirebaseConfigured } from '@/lib/firebase';
import { GoogleButton } from './GoogleButton';

type AuthResponse = { token: string; user: { name: string | null; email: string } };

/** Only allow same-site relative redirects after login (no open redirects). */
function safeNext(raw: string | null) {
  if (!raw || !raw.startsWith('/') || raw.includes('\\') || [...raw].some((c) => c.charCodeAt(0) < 32)) return '/';
  if (typeof window === 'undefined') return '/';
  try {
    const url = new URL(raw, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : '/';
  } catch {
    return '/';
  }
}

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const router = useRouter();
  const next = safeNext(useSearchParams().get('next'));
  const [busy, setBusy] = useState(false);
  const [gBusy, setGBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const isLogin = mode === 'login';

  // Load Firebase Auth ahead of the click, so the Google popup opens within the click's user activation.
  useEffect(() => {
    if (isFirebaseConfigured) import('firebase/auth').catch(() => undefined);
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body: Record<string, string> = { email: String(f.get('email')).trim(), password: String(f.get('password')) };
    if (!isLogin && f.get('name')) body.name = String(f.get('name')).trim();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<AuthResponse>(`/auth/${mode}`, { method: 'POST', body: JSON.stringify(body) });
      done(res, isLogin ? 'Welcome back' : 'Account created');
    } catch (err) {
      setError((err as Error).message);
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function done(res: AuthResponse, greeting: string) {
    setToken(res.token);
    toast.success(`${greeting}${res.user.name ? `, ${res.user.name}` : ''}`);
    router.replace(next);
    router.refresh();
  }

  async function google() {
    setGBusy(true);
    setError(null);
    try {
      const idToken = await googleIdToken();
      done(await apiFetch<AuthResponse>('/auth/google', { method: 'POST', body: JSON.stringify({ idToken }) }), 'Welcome');
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        const msg =
          code === 'auth/popup-blocked' ? 'Your browser blocked the Google popup. Allow popups and try again.' : (err as Error).message;
        setError(msg);
        toast.error(msg);
      }
    } finally {
      setGBusy(false);
    }
  }

  const other = isLogin ? '/register' : '/login';
  const withNext = next === '/' ? other : `${other}?next=${encodeURIComponent(next)}`;

  return (
    <div className="shell flex min-h-[80vh] items-center justify-center pt-24 pb-16">
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}
        className="glass w-full max-w-md rounded-[2rem] p-8 sm:p-10"
      >
        <h1 className="text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
        <p className="mt-2 font-medium text-muted">
          {isLogin ? 'Sign in to keep your watchlist in sync.' : 'Save titles to your watchlist and pick your streaming services.'}
        </p>

        {isFirebaseConfigured && (
          <div className="mt-8">
            <GoogleButton onClick={google} busy={gBusy} />
            <div className="my-6 flex items-center gap-3 text-xs font-bold tracking-wide text-muted uppercase">
              <span className="h-px flex-1 bg-line" />
              or with email
              <span className="h-px flex-1 bg-line" />
            </div>
          </div>
        )}

        <form onSubmit={submit} className={isFirebaseConfigured ? 'space-y-4' : 'mt-8 space-y-4'}>
          {!isLogin && (
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold">Name</span>
              <input name="name" autoComplete="name" maxLength={60} className="input" placeholder="Your name" />
            </label>
          )}
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">Email</span>
            <input name="email" type="email" required autoComplete="email" className="input" placeholder="you@example.com" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">Password</span>
            <span className="relative block">
              <input
                name="password"
                type={show ? 'text' : 'password'}
                required
                minLength={isLogin ? 1 : 8}
                maxLength={72}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                className="input pr-12"
                placeholder={isLogin ? 'Your password' : 'At least 8 characters'}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-3 flex items-center text-muted hover:text-text"
              >
                {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </span>
          </label>

          {error && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              role="alert"
              className="text-sm font-bold text-red-400"
            >
              {error}
            </motion.p>
          )}

          <motion.button whileTap={{ scale: 0.97 }} disabled={busy} className="btn-primary w-full justify-center py-3 text-base">
            {busy && <Loader2 className="size-5 animate-spin" />}
            {isLogin ? 'Sign in' : 'Create account'}
          </motion.button>
        </form>

        <p className="mt-6 text-center text-sm font-medium text-muted">
          {isLogin ? (
            <>
              New to <strong className="font-extrabold tracking-[-0.02em]">StreamSphere</strong>?
            </>
          ) : (
            'Already have an account?'
          )}{' '}
          <Link href={withNext} className="font-bold text-primary-text">
            {isLogin ? 'Create an account' : 'Sign in'}
          </Link>
        </p>
        <p className="mt-4 text-center text-xs font-medium text-muted">
          By continuing you agree to the{' '}
          <Link href="/terms" className="underline underline-offset-2 hover:text-text">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-text">
            Privacy Policy
          </Link>
          .
        </p>
      </motion.div>
    </div>
  );
}
