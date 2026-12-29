'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { EmptyState } from './EmptyState';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
const EVERY_MS = 5000;
const MAX_TRIES = 15;

/** Shown while the API is asleep (free hosting needs about half a minute to start). Reloads the page's data until it answers. */
export function ServerWaking() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tries, setTries] = useState(0);
  const gaveUp = tries >= MAX_TRIES;

  // The website's own requests did not wake the sleeping API on Render, but a direct one does, so the browser sends it.
  useEffect(() => {
    if (!gaveUp) fetch(`${API}/health`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
  }, [gaveUp]);

  useEffect(() => {
    if (pending || gaveUp) return;
    const timer = setTimeout(() => {
      setTries((n) => n + 1);
      startTransition(() => router.refresh());
    }, EVERY_MS);
    return () => clearTimeout(timer);
  }, [pending, gaveUp, tries, router]);

  return (
    <div className="shell pt-28" role="status">
      <EmptyState figure="plug" label="A plug that stops short of its socket">
        {gaveUp ? 'We can’t reach our server right now.' : 'Waking up the server…'}
        <p className="mt-2 text-base font-medium text-muted">
          {gaveUp ? 'Please try again in a few minutes.' : 'This can take up to a minute. The page will load by itself.'}
        </p>
        {gaveUp && (
          <button type="button" className="btn-light mt-5" onClick={() => setTries(0)}>
            Try again
          </button>
        )}
      </EmptyState>
    </div>
  );
}
