'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/client';

export interface Reviews {
  users: number;
  count: number;
  average: number | null;
  ratings: Record<string, number>;
  mine: { id: number; rating: number; text: string } | null;
  reviews: { id: number; name: string; rating: number; text: string; updatedAt: string }[];
}

const EASE = [0.23, 1, 0.32, 1] as const;
const FIVE = [1, 2, 3, 4, 5];
const WORDS = ['How was it?', 'Not for me', 'Needs work', 'It is okay', 'Useful', 'Love it'];
const MAX = 500;
const day = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' });

function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="flex gap-0.5">
      {FIVE.map((n) => (
        <Star key={n} className={`size-4 ${n <= rating ? 'fill-gold text-gold' : 'text-white/20'}`} aria-hidden />
      ))}
    </span>
  );
}

/** Average rating with how many people gave each number of stars. */
export function RatingBars({ average, count, ratings }: { average: number; count: number; ratings: Record<string, number> }) {
  return (
    <div className="mt-10 flex max-w-lg items-center gap-8">
      <div>
        <p className="text-6xl leading-none font-extrabold tracking-[-0.05em] tabular-nums">{average}</p>
        <p className="mt-2 text-sm font-semibold whitespace-nowrap text-muted">
          from {count} {count === 1 ? 'review' : 'reviews'}
        </p>
      </div>
      <ul className="flex-1 space-y-1.5">
        {FIVE.toReversed().map((n, i) => (
          <li key={n} className="flex items-center gap-3 text-sm font-bold text-muted tabular-nums">
            <span className="w-2">{n}</span>
            <span className="sr-only">stars:</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <motion.span
                className="block h-full origin-left rounded-full bg-gold"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: ratings[n] / count }}
                transition={{ duration: 0.7, delay: i * 0.05, ease: EASE }}
              />
            </span>
            <span className="w-6 text-right">{ratings[n]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Pick the stars first; the text box opens after that. Creates or edits the signed-in user's review. */
export function ReviewForm({ mine, signedIn }: { mine: Reviews['mine']; signedIn: boolean }) {
  const router = useRouter();
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState(mine?.text ?? '');
  const [busy, setBusy] = useState(false);
  const shown = hover || rating;
  const unchanged = mine?.rating === rating && mine.text === text.trim();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/reviews', { method: 'PUT', body: JSON.stringify({ rating, text }) });
      toast.success(mine ? 'Review updated' : 'Review posted. Thank you!');
      router.refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-[2rem] bg-surface-2 p-6 sm:p-8">
      <fieldset onPointerLeave={() => setHover(0)}>
        <legend className="sr-only">Rating</legend>
        <p aria-hidden className="relative h-9 overflow-hidden text-2xl font-extrabold tracking-tight sm:text-3xl">
          <AnimatePresence initial={false}>
            <motion.span
              key={shown}
              className="absolute inset-x-0"
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.18, ease: EASE }}
            >
              {WORDS[shown]}
            </motion.span>
          </AnimatePresence>
        </p>
        <div className="mt-4 -ml-2 flex">
          {FIVE.map((n) => (
            <label
              key={n}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(n)}
              className="cursor-pointer rounded-2xl p-2 max-[359px]:p-1.5 transition-transform duration-150 ease-out active:scale-90 has-focus-visible:outline-2 has-focus-visible:outline-primary"
            >
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <span className="sr-only">{`${n} ${n === 1 ? 'star' : 'stars'}, ${WORDS[n]}`}</span>
              <Star
                aria-hidden
                strokeWidth={1.5}
                style={{ transitionDelay: `${shown ? (n - 1) * 25 : 0}ms` }}
                className={`size-10 transition-colors duration-200 max-[359px]:size-8 sm:size-12 ${n <= shown ? 'fill-gold text-gold' : 'fill-transparent text-white/30'}`}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <AnimatePresence initial={false}>
        {rating > 0 && (
          <motion.div
            key="more"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="-mx-2 overflow-hidden px-2"
          >
            {signedIn ? (
              <div className="pt-6 pb-1">
                <label htmlFor="review-text" className="font-bold">
                  What worked, and what should be better?
                </label>
                <textarea
                  id="review-text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  required
                  minLength={3}
                  maxLength={MAX}
                  rows={4}
                  className="input mt-3 resize-none [field-sizing:content] min-h-32 bg-bg"
                />
                <p className="mt-2 flex justify-between gap-4 text-sm font-medium text-muted">
                  Your first name and this review will be public.
                  <span className="tabular-nums" aria-label={`${text.length} of ${MAX} characters`}>
                    {text.length}/{MAX}
                  </span>
                </p>
                <div className="mt-5 flex items-center gap-2">
                  <button disabled={busy || unchanged} className="btn-primary px-7 py-3">
                    {mine ? 'Update review' : 'Post review'}
                  </button>
                  {mine && <RemoveReview id={mine.id} label="Delete my review" />}
                </div>
              </div>
            ) : (
              <div className="pt-6 pb-1">
                <p className="font-medium text-muted">Sign in to post it, so each person reviews only once.</p>
                <Link href="/login?next=/reviews" className="btn-primary mt-4 px-7 py-3">
                  Sign in to review
                </Link>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

function RemoveReview({ id, label }: { id: number; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={busy}
      className="grid size-11 place-items-center rounded-full text-muted transition-colors duration-200 hover:bg-red-500/15 hover:text-red-400"
      onClick={async () => {
        setBusy(true);
        try {
          await apiFetch(`/reviews/${id}`, { method: 'DELETE' });
          toast.success('Review deleted');
          router.refresh();
        } catch (e) {
          toast.error((e as Error).message);
          setBusy(false);
        }
      }}
    >
      <Trash2 className="size-[18px]" aria-hidden />
    </button>
  );
}

export function ReviewList({ reviews, mineId, isAdmin }: { reviews: Reviews['reviews']; mineId?: number; isAdmin: boolean }) {
  return (
    <section aria-label="Reviews" className="mt-20 border-t border-line pt-12">
      {reviews.length ? (
        <ul className="grid gap-x-16 gap-y-14 md:grid-cols-2">
          <AnimatePresence mode="popLayout" initial={false}>
            {reviews.map((r) => (
              <motion.li
                key={r.id}
                layout="position"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                <Stars rating={r.rating} />
                <blockquote className="mt-4 text-xl leading-relaxed font-medium break-words whitespace-pre-line sm:text-2xl sm:leading-snug">
                  {r.text}
                </blockquote>
                <div className="mt-4 flex min-h-11 items-center gap-3">
                  <strong className="font-extrabold">{r.name}</strong>
                  <span className="text-sm font-medium text-muted">
                    {r.id === mineId ? 'Your review' : day.format(new Date(r.updatedAt))}
                  </span>
                  {isAdmin && r.id !== mineId && <RemoveReview id={r.id} label={`Delete the review by ${r.name}`} />}
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <p className="py-8 text-2xl font-bold tracking-tight text-muted">No reviews yet. Choose your stars to write the first one.</p>
      )}
    </section>
  );
}
