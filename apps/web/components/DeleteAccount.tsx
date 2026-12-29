'use client';
import { useState } from 'react';
import { toast } from 'sonner';
import { apiFetch, setToken } from '@/lib/client';

/** Deletes the account and all its data, after a second click to confirm. */
export function DeleteAccount() {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    try {
      await apiFetch('/me', { method: 'DELETE' });
      setToken(null);
      location.assign('/'); // full load, so nothing of the account stays in memory
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <section className="shell mt-16">
      <div className="border-t border-line pt-8">
        <h2 className="text-xl font-extrabold tracking-tight">Delete account</h2>
        <p className="mt-1 max-w-xl font-medium text-muted">
          Removes your account, services, watchlist, watch history and review. This cannot be undone.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {asking ? (
            <>
              <button type="button" onClick={remove} disabled={busy} className="btn bg-red-500 text-white hover:bg-red-600">
                Yes, delete everything
              </button>
              <button type="button" onClick={() => setAsking(false)} disabled={busy} className="btn-ghost">
                Keep my account
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setAsking(true)} className="btn-ghost">
              Delete my account
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
