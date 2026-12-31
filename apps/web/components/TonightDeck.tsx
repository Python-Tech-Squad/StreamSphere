'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react';
import { Bookmark, Info, RotateCcw, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, getToken } from '@/lib/client';
import type { ProviderLite, TitleCard } from '@/lib/types';
import { EmptyState } from './EmptyState';
import { ProviderLogo, Rating } from './TitleCard';

type Card = TitleCard & { runtime: number | null };
type Placed = Card & { order: number }; // order fixes who lies on top, also while a card flies off
type Dir = 1 | -1;
type Filters = { mood: string; time: number; type: '' | 'MOVIE' | 'SERIES'; apps: number[]; mine: boolean };

const MOODS = [
  { id: 'laugh', label: 'Make me laugh', genres: [35] },
  { id: 'thrill', label: 'Keep me guessing', genres: [53, 80, 9648] },
  { id: 'action', label: 'Action', genres: [28, 12, 10759] },
  { id: 'love', label: 'Romance', genres: [10749] },
  { id: 'scare', label: 'Scare me', genres: [27] },
  { id: 'wonder', label: 'Another world', genres: [878, 14, 10765] },
  { id: 'feel', label: 'A good drama', genres: [18] },
  { id: 'animated', label: 'Animated', genres: [16] },
];
const TIMES = [
  { max: 0, label: 'Any length' },
  { max: 35, label: 'About 30 min' },
  { max: 60, label: 'Up to 1 hour' },
  { max: 120, label: 'Up to 2 hours' },
];
const TYPES = [
  { id: '', label: 'Both' },
  { id: 'MOVIE', label: 'Movies' },
  { id: 'SERIES', label: 'Series' },
] as const;

const PICKS = 'ss_picks'; // picks of people who are not signed in stay in their browser
const SEEN_MAX = 300;
const length = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m} min`);

export function TonightDeck({ providers, hasServices }: { providers: ProviderLite[]; hasServices: boolean }) {
  const [filters, setFilters] = useState<Filters>({ mood: '', time: 0, type: '', apps: [], mine: hasServices });
  const [deck, setDeck] = useState<Placed[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'end' | 'error'>('loading');
  const [picks, setPicks] = useState<Card[]>([]);
  const [last, setLast] = useState<{ card: Placed; dir: Dir } | null>(null);
  const [dir, setDir] = useState<Dir>(1);
  const [signedIn, setSignedIn] = useState(true);
  const seen = useRef<number[]>([]);
  const order = useRef(0);
  const request = useRef(0);

  const load = useCallback(async (f: Filters, held: Placed[]) => {
    const mine = ++request.current;
    setState('loading');
    const q = new URLSearchParams({ exclude: [...seen.current, ...held.map((c) => c.id)].join(',') });
    const mood = MOODS.find((m) => m.id === f.mood);
    if (mood) q.set('genres', mood.genres.join(','));
    if (f.time) q.set('max_runtime', String(f.time));
    if (f.type) q.set('type', f.type);
    if (f.mine) q.set('mine', 'true');
    else if (f.apps.length) q.set('providers', f.apps.join(','));
    try {
      const more = await apiFetch<Card[]>(`/discover?${q}`);
      if (mine !== request.current) return; // the filters changed meanwhile
      setDeck((d) => [...d, ...more.filter((c) => !d.some((x) => x.id === c.id)).map((c) => ({ ...c, order: order.current++ }))]);
      setState(more.length ? 'ready' : 'end');
    } catch {
      if (mine === request.current) setState('error');
    }
  }, []);

  // A new choice deals a new hand.
  useEffect(() => {
    setDeck([]);
    setLast(null);
    load(filters, []);
  }, [filters, load]);

  useEffect(() => {
    if (state === 'ready' && deck.length <= 3) load(filters, deck);
  }, [state, deck, filters, load]);

  // Picks made before signing in move to the watchlist on the first visit after it.
  useEffect(() => {
    let kept: Card[] = [];
    try {
      kept = JSON.parse(localStorage.getItem(PICKS) ?? '[]');
    } catch {
      // unreadable or blocked storage counts as no picks
    }
    const token = !!getToken();
    setSignedIn(token);
    if (!kept.length) return;
    setPicks(kept);
    if (!token) return;
    (async () => {
      try {
        const have = await apiFetch<{ title: { id: number } }[]>('/watchlist');
        const add = kept.filter((c) => !have.some((h) => h.title.id === c.id)); // never resets a "watched" mark
        await Promise.all(add.map((c) => apiFetch('/watchlist', { method: 'POST', body: JSON.stringify({ titleId: c.id }) })));
        localStorage.removeItem(PICKS);
        toast.success('Your picks are in your watchlist');
      } catch (e) {
        toast.error((e as Error).message);
      }
    })();
  }, []);

  const keep = (next: Card[]) => {
    setPicks(next);
    if (!getToken())
      try {
        localStorage.setItem(PICKS, JSON.stringify(next));
      } catch {
        // private mode: the picks last until the page closes
      }
  };

  const swipe = (d: Dir) => {
    const card = deck[0];
    if (!card) return;
    seen.current = [...seen.current, card.id].slice(-SEEN_MAX);
    setDir(d);
    setLast({ card, dir: d });
    setDeck((x) => x.slice(1));
    if (d < 0) return;
    const before = picks;
    keep([card, ...picks]);
    if (getToken())
      apiFetch('/watchlist', { method: 'POST', body: JSON.stringify({ titleId: card.id }) }).catch((e) => {
        setPicks(before);
        toast.error(`${card.name} was not saved: ${(e as Error).message}`);
      });
  };

  const undo = () => {
    if (!last) return;
    const { card, dir: d } = last;
    seen.current = seen.current.filter((id) => id !== card.id);
    setLast(null);
    setDeck((x) => [{ ...card, order: Math.min(card.order, ...x.map((c) => c.order - 1)) }, ...x]);
    if (d < 0) return;
    keep(picks.filter((p) => p.id !== card.id));
    if (getToken()) apiFetch(`/watchlist/${card.id}`, { method: 'DELETE' }).catch((e) => toast.error((e as Error).message));
  };

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));
  const top = deck[0];
  const startOver = () => {
    seen.current = [];
    setFilters({ mood: '', time: 0, type: '', apps: [], mine: false });
  };

  return (
    <div className="mt-6 grid gap-x-16 gap-y-6 sm:mt-8 lg:grid-cols-[1fr_24rem] lg:grid-rows-[auto_auto_1fr] lg:items-start">
      <Choice label="Mood">
        {MOODS.map((m) => (
          <Chip key={m.id} on={filters.mood === m.id} onClick={() => set({ mood: filters.mood === m.id ? '' : m.id })}>
            {m.label}
          </Chip>
        ))}
      </Choice>
      {/* On phones the cards come right after the mood, so they are on the first screen. */}
      <div className="order-2 grid min-w-0 gap-6 lg:order-none">
        <Choice label="Time" hint="For a series, this is one episode.">
          {TIMES.map((t) => (
            <Chip key={t.max} on={filters.time === t.max} onClick={() => set({ time: t.max })}>
              {t.label}
            </Chip>
          ))}
        </Choice>
        <Choice label="Type">
          {TYPES.map((t) => (
            <Chip key={t.id} on={filters.type === t.id} onClick={() => set({ type: t.id })}>
              {t.label}
            </Chip>
          ))}
        </Choice>
        <Choice label="Apps">
          {hasServices && (
            <Chip on={filters.mine} onClick={() => set({ mine: !filters.mine, apps: [] })}>
              My services
            </Chip>
          )}
          {providers.map((p) => (
            <Chip
              key={p.id}
              on={!filters.mine && filters.apps.includes(p.id)}
              onClick={() =>
                set({
                  mine: false,
                  apps: filters.apps.includes(p.id) ? filters.apps.filter((a) => a !== p.id) : [...filters.apps, p.id],
                })
              }
            >
              <ProviderLogo p={p} size={20} /> {p.name}
            </Chip>
          ))}
        </Choice>
      </div>

      <section
        aria-label="Suggestions"
        className="order-1 flex min-w-0 flex-col items-center lg:order-none lg:col-start-2 lg:row-span-3 lg:row-start-1"
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') swipe(-1);
          if (e.key === 'ArrowRight') swipe(1);
        }}
      >
        <p className="sr-only" aria-live="polite">
          {top ? `${top.name}, ${top.year ?? ''}` : ''}
        </p>
        <div className="relative aspect-[2/3] h-[clamp(20rem,50svh,31rem)] lg:h-[clamp(20rem,58svh,31rem)] max-w-full">
          <AnimatePresence custom={dir}>
            {deck.slice(0, 3).map((c, i) => (
              <SwipeCard key={c.id} card={c} depth={i} onSwipe={swipe} />
            ))}
          </AnimatePresence>
          {!top && state === 'loading' && <div className="shimmer absolute inset-0 rounded-[1.75rem]" />}
        </div>
        {!top && state !== 'loading' && state !== 'ready' ? (
          <div className="-mt-[clamp(20rem,50svh,31rem)] lg:-mt-[clamp(20rem,58svh,31rem)] flex min-h-[clamp(20rem,50svh,31rem)] lg:min-h-[clamp(20rem,58svh,31rem)] w-full flex-col items-center justify-center gap-4">
            <EmptyState
              figure={state === 'end' ? 'loupe' : 'plug'}
              label={state === 'end' ? 'A magnifying loupe over a blank sheet' : 'A plug that stops short of its socket'}
            >
              {state === 'end' ? 'Nothing left for these choices.' : 'Suggestions could not load.'}
            </EmptyState>
            <button type="button" className="btn-light" onClick={state === 'end' ? startOver : () => load(filters, [])}>
              {state === 'end' ? 'Clear choices' : 'Try again'}
            </button>
          </div>
        ) : (
          <div className="mt-6 flex items-center gap-4">
            <Round label="Skip" onClick={() => swipe(-1)} disabled={!top} className="size-16 bg-surface-3 hover:bg-white/20">
              <X className="size-7" aria-hidden />
            </Round>
            <Round label="Undo" onClick={undo} disabled={!last} className="size-12 bg-surface-2 text-muted hover:text-white">
              <RotateCcw className="size-5" aria-hidden />
            </Round>
            {top ? (
              <Link
                href={`/title/${top.id}`}
                aria-label={`Details of ${top.name}`}
                title="Details"
                className="grid size-12 place-items-center rounded-full bg-surface-2 text-muted transition-colors hover:text-white"
              >
                <Info className="size-5" aria-hidden />
              </Link>
            ) : (
              <span className="size-12" />
            )}
            <Round
              label="Save"
              onClick={() => swipe(1)}
              disabled={!top}
              className="size-16 bg-primary text-on-primary hover:bg-primary-strong"
            >
              <Bookmark className="size-7" aria-hidden />
            </Round>
          </div>
        )}
      </section>

      {picks.length > 0 && (
        <section className="order-3 min-w-0 lg:order-none" aria-label="Your picks">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold tracking-tight">Your picks</h2>
            {signedIn ? (
              <Link href="/watchlist" className="text-sm font-bold text-primary-text">
                Open watchlist
              </Link>
            ) : (
              <Link href="/login?next=/tonight" className="text-sm font-bold text-primary-text">
                Sign in to save them
              </Link>
            )}
          </div>
          <ul className="no-scrollbar mt-4 flex gap-3 overflow-x-auto pb-2">
            {picks.map((p) => (
              <li key={p.id} className="w-24 shrink-0">
                <Link href={`/title/${p.id}`}>
                  <img src={p.posterUrl!} alt="" width={96} height={144} className="aspect-[2/3] w-full rounded-xl object-cover" />
                  <span className="mt-2 block truncate text-sm font-bold">{p.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** One poster in the pile. The top one follows the finger or mouse and flies off when thrown far or fast enough. */
function SwipeCard({ card, depth, onSwipe }: { card: Placed; depth: number; onSwipe: (d: Dir) => void }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-14, 14]);
  const save = useTransform(x, [30, 110], [0, 1]);
  const skip = useTransform(x, [-110, -30], [1, 0]);
  const top = depth === 0;

  const release = (_: unknown, { offset, velocity }: PanInfo) => {
    if (Math.abs(offset.x) > 110 || (Math.abs(velocity.x) > 500 && offset.x * velocity.x > 0)) onSwipe(offset.x > 0 ? 1 : -1);
  };

  return (
    <motion.article
      inert={!top}
      drag={top ? 'x' : false}
      dragSnapToOrigin
      dragElastic={0.9}
      dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={release}
      style={{ x, rotate, zIndex: 100000 - card.order }}
      variants={{
        in: { scale: 0.9, y: 28, opacity: 0 },
        rest: { scale: 1 - depth * 0.05, y: depth * 14, opacity: 1 },
        out: (d: Dir) => ({ x: d * 420, opacity: 0, transition: { duration: 0.28, ease: [0.23, 1, 0.32, 1] } }),
      }}
      initial="in"
      animate="rest"
      exit="out"
      transition={{ type: 'spring', duration: 0.4, bounce: 0.12 }}
      className={`absolute inset-0 overflow-hidden rounded-[1.75rem] bg-surface-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10 ${top ? 'cursor-grab active:cursor-grabbing' : ''}`}
    >
      <img src={card.posterUrl!} alt="" draggable={false} className="size-full object-cover select-none" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/85 to-transparent p-5 pt-24 select-none">
        <h2 className="line-clamp-2 text-2xl leading-tight font-extrabold tracking-tight">{card.name}</h2>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-sm font-bold text-white/80">
          <Rating value={card.rating} />
          {card.year && <span>{card.year}</span>}
          {card.runtime && <span>{card.type === 'SERIES' ? `${length(card.runtime)} episodes` : length(card.runtime)}</span>}
        </p>
        {card.providers.length > 0 ? (
          <div className="mt-3 flex items-center gap-1.5">
            {card.providers.slice(0, 5).map((p) => (
              <ProviderLogo key={p.id} p={p} size={28} />
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm font-semibold text-white/70">Streaming app not known yet</p>
        )}
      </div>
      <Stamp style={{ opacity: save }} className="left-5 bg-primary text-on-primary">
        Save
      </Stamp>
      <Stamp style={{ opacity: skip }} className="right-5 bg-white text-black">
        Skip
      </Stamp>
    </motion.article>
  );
}

function Stamp({ className, children, ...rest }: React.ComponentProps<typeof motion.span>) {
  return (
    <motion.span aria-hidden className={`absolute top-5 rounded-full px-4 py-1.5 text-base font-extrabold ${className}`} {...rest}>
      {children}
    </motion.span>
  );
}

function Round({ label, className, ...rest }: { label: string } & React.ComponentProps<'button'>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid place-items-center rounded-full transition-[background-color,color,scale] duration-150 ease-out active:scale-95 disabled:pointer-events-none disabled:opacity-35 ${className}`}
      {...rest}
    />
  );
}

function Choice({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2.5 text-base font-extrabold tracking-tight">
        {label}
        {hint && <span className="ml-3 text-sm font-semibold text-muted">{hint}</span>}
      </legend>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">{children}</div>
    </fieldset>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`chip shrink-0 ${on ? 'chip-on' : ''}`}>
      {children}
    </button>
  );
}
