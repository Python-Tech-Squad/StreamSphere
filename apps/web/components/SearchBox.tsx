'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { ArrowRight, LoaderCircle, Search } from 'lucide-react';
import { apiFetch } from '@/lib/client';
import type { TitleCard } from '@/lib/types';
import { hideIfBroken, PosterFallback, ProviderLogo, Rating } from './TitleCard';

const PAUSE = 180; // ms without typing before we ask the API

/** Search field that shows matching titles while you type. Works as a plain form without scripts. */
export function SearchBox({ initial = '', className = '', compact = false }: { initial?: string; className?: string; compact?: boolean }) {
  const [q, setQ] = useState(initial);
  const [found, setFound] = useState<{ q: string; items: TitleCard[] } | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLFormElement>(null);
  const id = useId();
  const router = useRouter();
  const [loading, startLoading] = useTransition();
  const term = q.trim();

  useEffect(() => {
    if (!open || term.length < 2) return;
    const stop = new AbortController();
    const timer = setTimeout(() => {
      apiFetch<TitleCard[]>(`/suggest?q=${encodeURIComponent(term)}`, { signal: stop.signal })
        .then((items) => {
          setFound({ q: term, items });
          setActive(-1);
        })
        .catch(() => {}); // Enter still searches
    }, PAUSE);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [term, open]);

  const items = found?.items ?? [];
  const shown = open && term.length >= 2 && !!found;

  const go = (href: string) => {
    setOpen(false);
    (document.activeElement as HTMLElement | null)?.blur();
    startLoading(() => router.push(href));
  };
  const all = `/search?q=${encodeURIComponent(term)}`;

  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') setOpen(false);
    if (!shown || !items.length || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    const step = e.key === 'ArrowDown' ? 1 : -1;
    setActive((a) => ((a + 1 + step + items.length + 1) % (items.length + 1)) - 1); // -1 is the text field itself
  };

  return (
    <form
      ref={box}
      action="/search"
      role="search"
      className={`relative ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        if (active >= 0 && shown) go(`/title/${items[active].id}`);
        else if (term) go(all);
      }}
      onBlur={(e) => !box.current?.contains(e.relatedTarget) && setOpen(false)}
    >
      <label
        className={`glass flex items-center gap-2 rounded-full px-4 focus-within:ring-2 focus-within:ring-primary ${compact ? 'w-60 max-w-full py-2 transition-[width] duration-300 ease-out focus-within:w-[21rem]' : 'w-full py-3'}`}
      >
        {loading ? (
          <LoaderCircle className="pending-mark size-4 shrink-0 animate-spin text-primary-text" aria-hidden />
        ) : (
          <Search className="size-4 shrink-0 text-muted" aria-hidden />
        )}
        <input
          name="q"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={keys}
          placeholder="Movies and shows"
          autoComplete="off"
          enterKeyHint="search"
          role="combobox"
          aria-label="Search"
          aria-expanded={shown}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={shown && active >= 0 ? `${id}-${active}` : undefined}
          className={`w-full min-w-0 bg-transparent font-semibold outline-none! placeholder:text-muted ${compact ? 'text-sm' : 'text-base'}`}
        />
      </label>

      {shown && (
        <div
          onMouseDown={(e) => e.preventDefault()} // keeps the field focused, so the click still lands
          className={`rise-in absolute top-full z-50 mt-2 overflow-hidden rounded-3xl border border-line bg-surface-2 p-2 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] ${compact ? 'right-0 w-[24rem]' : 'inset-x-0'}`}
        >
          <ul id={`${id}-list`} role="listbox" aria-label="Matching titles">
            {items.map((t, i) => (
              <li key={t.id} id={`${id}-${i}`} role="option" aria-selected={i === active}>
                <Link
                  href={`/title/${t.id}`}
                  tabIndex={-1}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // new tab or window
                    e.preventDefault();
                    go(`/title/${t.id}`);
                  }}
                  onPointerMove={() => setActive(i)}
                  className={`flex items-center gap-3 rounded-2xl p-2 ${i === active ? 'bg-white/10' : ''}`}
                >
                  <span className="relative h-[60px] w-10 shrink-0 overflow-hidden rounded-lg">
                    <PosterFallback className="size-4" />
                    {t.posterUrl && (
                      <img
                        {...hideIfBroken}
                        src={t.posterUrl.replace('/t/p/w342/', '/t/p/w92/')} // TMDB's small size loads much faster
                        alt=""
                        width={40}
                        height={60}
                        className="relative size-full object-cover"
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{t.name}</span>
                    <span className="mt-0.5 flex items-center gap-2 text-sm font-semibold text-muted">
                      {t.type === 'SERIES' ? 'Series' : 'Movie'}
                      {t.year && <span>{t.year}</span>}
                      <Rating value={t.rating} />
                    </span>
                  </span>
                  <span className="flex shrink-0 gap-1">
                    {t.providers.slice(0, 2).map((p) => (
                      <ProviderLogo key={p.id} p={p} size={24} />
                    ))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => go(all)}
            className="flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-sm font-bold text-muted transition-colors hover:bg-white/5 hover:text-white"
          >
            <span className="min-w-0 flex-1 truncate">
              {items.length ? `All results for “${term}”` : `No quick match. Search further for “${term}”`}
            </span>
            <ArrowRight className="size-4 shrink-0" aria-hidden />
          </button>
        </div>
      )}
    </form>
  );
}
