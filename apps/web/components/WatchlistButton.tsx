'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, getToken } from '@/lib/client';

type Status = 'WANT' | 'WATCHING' | 'WATCHED' | null;

export function WatchlistButton({ titleId, name, initial }: { titleId: number; name: string; initial: Status }) {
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
        toast(`Removed ${name} from your watchlist`);
      } else {
        await apiFetch('/watchlist', { method: 'POST', body: JSON.stringify({ titleId }) });
        setStatus('WANT');
        toast.success(`${name} added to your watchlist`, { action: { label: 'View', onClick: () => router.push('/watchlist') } });
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.button
      whileTap={{ scale: 0.94 }}
      onClick={toggle}
      disabled={busy}
      className={status ? 'btn-ghost px-6 py-3 text-base' : 'btn-light px-6 py-3 text-base'}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={status ? 'on' : 'off'}
          initial={{ scale: 0.4, opacity: 0, rotate: -90 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 26 }}
        >
          {status ? <Check className="size-5" /> : <Plus className="size-5" />}
        </motion.span>
      </AnimatePresence>
      {status ? 'In watchlist' : 'Watchlist'}
    </motion.button>
  );
}
