'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, getToken } from '@/lib/client';

type Status = 'WANT' | 'WATCHING' | 'WATCHED' | null;

export function WatchlistButton({ titleId, initial }: { titleId: number; initial: Status }) {
  const [status, setStatus] = useState<Status>(initial);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function toggle() {
    if (!getToken()) return router.push(`/login?next=/title/${titleId}`);
    setBusy(true);
    try {
      if (status) {
        await apiFetch(`/watchlist/${titleId}`, { method: 'DELETE' });
        setStatus(null);
      } else {
        await apiFetch('/watchlist', { method: 'POST', body: JSON.stringify({ titleId }) });
        setStatus('WANT');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button onClick={toggle} disabled={busy} className={status ? 'btn-ghost' : 'btn-primary'}>
      {status ? '✓ In watchlist' : '+ Watchlist'}
    </button>
  );
}
