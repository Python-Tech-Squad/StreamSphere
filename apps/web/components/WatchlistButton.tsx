'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Check, CheckCircle2, Eye, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, getToken } from '@/lib/client';

type Status = 'WANT' | 'WATCHING' | 'WATCHED' | null;

/** A new state shows at once: fading white to black would pass through grey on grey, with icon and label unreadable. */
const AT_ONCE = 'transition-transform!';

/** Dark enough for white icons to stay readable on a bright backdrop, also while hovered or pressed. */
const ON_PHOTO =
  'btn border border-white/25 bg-black/55 px-6 py-3 text-base text-white backdrop-blur-md hover:border-white/50 hover:bg-black/70';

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

  /** Shows the new state at once and puts the old one back if saving fails. */
  async function change(next: Status, path: string, init: RequestInit, done: () => void) {
    if (!getToken()) return router.push(`/login?next=/title/${titleId}`);
    if (busy) return;
    const before = status;
    setStatus(next);
    setBusy(true);
    try {
      await apiFetch(path, init);
      done();
      router.refresh();
    } catch (e) {
      setStatus(before);
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const toggleList = () =>
    status
      ? change(null, `/watchlist/${titleId}`, { method: 'DELETE' }, () => toast(`Removed ${name} from your watchlist`))
      : change('WANT', '/watchlist', { method: 'POST', body: JSON.stringify({ titleId }) }, () =>
          toast.success(`${name} added to your watchlist`, { action: { label: 'View', onClick: () => router.push('/watchlist') } }),
        );

  const toggleWatched = () =>
    status === 'WATCHED'
      ? change('WANT', `/watchlist/${titleId}`, { method: 'PATCH', body: JSON.stringify({ status: 'WANT' }) }, () =>
          toast(`${name} removed from your history`),
        )
      : change('WATCHED', '/watchlist', { method: 'POST', body: JSON.stringify({ titleId, status: 'WATCHED' }) }, () =>
          toast.success(`${name} added to your watch history`, { action: { label: 'History', onClick: () => router.push('/profile') } }),
        );

  const watched = status === 'WATCHED';
  return (
    <>
      <motion.button
        whileTap={{ scale: 0.94 }}
        onClick={toggleList}
        aria-busy={busy}
        aria-pressed={!!status}
        className={`${AT_ONCE} ${status ? ON_PHOTO : 'btn-light px-6 py-3 text-base'}`}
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
        aria-busy={busy}
        aria-pressed={watched}
        className={`${AT_ONCE} ${ON_PHOTO} ${watched ? 'border-ok/70! text-ok!' : ''}`}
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
