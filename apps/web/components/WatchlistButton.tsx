'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Check, CheckCircle2, Eye, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, getToken } from '@/lib/client';

type Status = 'WANT' | 'WATCHING' | 'WATCHED' | null;

const swap = {
  initial: { scale: 0.4, opacity: 0, rotate: -90 },
  animate: { scale: 1, opacity: 1, rotate: 0 },
  exit: { scale: 0.4, opacity: 0 },
  transition: { type: 'spring' as const, stiffness: 500, damping: 26 },
};

/** Watchlist toggle plus "Mark watched" (feeds the profile's watch history). Both share one status. */
export function WatchlistButton({ titleId, name, initial }: { titleId: number; name: string; initial: Status }) {
  const [status, setStatus] = useState<Status>(initial);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function run(fn: () => Promise<void>) {
    if (!getToken()) return router.push(`/login?next=/title/${titleId}`);
    setBusy(true);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const toggleList = () =>
    run(async () => {
      if (status) {
        await apiFetch(`/watchlist/${titleId}`, { method: 'DELETE' });
        setStatus(null);
        toast(`Removed ${name} from your watchlist`);
      } else {
        await apiFetch('/watchlist', { method: 'POST', body: JSON.stringify({ titleId }) });
        setStatus('WANT');
        toast.success(`${name} added to your watchlist`, { action: { label: 'View', onClick: () => router.push('/watchlist') } });
      }
    });

  const toggleWatched = () =>
    run(async () => {
      if (status === 'WATCHED') {
        await apiFetch(`/watchlist/${titleId}`, { method: 'PATCH', body: JSON.stringify({ status: 'WANT' }) });
        setStatus('WANT');
        toast(`${name} removed from your history`);
      } else {
        await apiFetch('/watchlist', { method: 'POST', body: JSON.stringify({ titleId, status: 'WATCHED' }) });
        setStatus('WATCHED');
        toast.success(`${name} added to your watch history`, { action: { label: 'History', onClick: () => router.push('/profile') } });
      }
    });

  const watched = status === 'WATCHED';
  return (
    <>
      <motion.button
        whileTap={{ scale: 0.94 }}
        onClick={toggleList}
        disabled={busy}
        aria-pressed={!!status}
        className={status ? 'btn-ghost px-6 py-3 text-base' : 'btn-light px-6 py-3 text-base'}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={status ? 'on' : 'off'} {...swap}>
            {status ? <Check className="size-5" aria-hidden /> : <Plus className="size-5" aria-hidden />}
          </motion.span>
        </AnimatePresence>
        {status ? 'In watchlist' : 'Watchlist'}
      </motion.button>
      <motion.button
        whileTap={{ scale: 0.94 }}
        onClick={toggleWatched}
        disabled={busy}
        aria-pressed={watched}
        className={`btn px-6 py-3 text-base ${watched ? 'border border-ok/50 bg-ok/15 text-ok' : 'btn-ghost'}`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={watched ? 'on' : 'off'} {...swap}>
            {watched ? <CheckCircle2 className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
          </motion.span>
        </AnimatePresence>
        {watched ? 'Watched' : 'Mark watched'}
      </motion.button>
    </>
  );
}
