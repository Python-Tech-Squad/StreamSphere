'use client';
import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Info, Play } from 'lucide-react';
import type { TitleCard } from '@/lib/types';
import { HoverLink } from './HoverLink';
import { ProviderLogo, Rating } from './TitleCard';

const DURATION = 7000;
const EASE = [0.25, 0.1, 0.25, 1] as const;

/** Full-bleed featured carousel: slow zoom backdrop, auto-advance with progress bars, pause on hover, arrows/keys/swipe. */
export function Hero({ items }: { items: TitleCard[] }) {
  const slides = items.filter((t) => t.backdropUrl).slice(0, 6);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [paused, setPaused] = useState(false);
  const go = useCallback(
    (n: number) => {
      setDir(n >= 0 ? 1 : -1);
      setI((cur) => (cur + n + slides.length) % slides.length);
    },
    [slides.length],
  );

  useEffect(() => {
    if (paused || slides.length < 2) return;
    const id = setTimeout(() => go(1), DURATION);
    return () => clearTimeout(id);
  }, [i, paused, go, slides.length]);

  if (!slides.length) return null;
  const t = slides[i];

  return (
    <section
      className="relative flex min-h-[max(78svh,560px)] w-full flex-col overflow-hidden"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1);
        if (e.key === 'ArrowLeft') go(-1);
      }}
      aria-roledescription="carousel"
      aria-label="Featured titles"
    >
      <AnimatePresence initial={false} custom={dir}>
        <motion.div
          key={t.id}
          custom={dir}
          className="absolute inset-0 will-change-transform"
          initial={{ opacity: 0, scale: 1.08 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ opacity: { duration: 0.9, ease: EASE }, scale: { duration: DURATION / 1000 + 1, ease: 'linear' } }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.12}
          onDragEnd={(_, info) => Math.abs(info.offset.x) > 80 && go(info.offset.x < 0 ? 1 : -1)}
        >
          <Image
            src={t.backdropUrl!}
            alt=""
            fill
            priority={i === 0}
            sizes="100vw"
            quality={70}
            className="object-cover"
            draggable={false}
          />
        </motion.div>
      </AnimatePresence>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/10 to-black/30" />
      {/* Some artwork has the title painted in; this keeps the buttons and slide marks readable on top of it. */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_170%_60%_at_12%_100%,rgb(0_0_0/0.85)_40%,transparent)] sm:bg-[radial-gradient(ellipse_80%_62%_at_12%_100%,rgb(0_0_0/0.92)_35%,transparent)]" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/75 via-black/15 to-transparent" />

      <div className="shell relative flex flex-1 flex-col justify-end pt-28 pb-16 sm:pb-20">
        <AnimatePresence mode="wait">
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
            transition={{ duration: 0.3, ease: EASE }}
            className="max-w-2xl"
          >
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-extrabold uppercase tracking-[0.16em] backdrop-blur">
              Featured · {t.type === 'SERIES' ? 'Series' : 'Film'}
            </p>
            <h1 className="text-5xl font-extrabold leading-[0.95] tracking-[-0.035em] sm:text-6xl lg:text-7xl">{t.name}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-sm font-bold text-white/80">
              <Rating value={t.rating} className="text-base" />
              {t.year && <span>{t.year}</span>}
              {t.providers.length > 0 && (
                <span className="flex items-center gap-1.5">
                  on
                  {t.providers.slice(0, 3).map((p) => (
                    <ProviderLogo key={p.id} p={p} size={24} />
                  ))}
                </span>
              )}
            </div>
            {t.overview && (
              <p className="mt-4 line-clamp-3 max-w-xl text-base font-medium leading-relaxed text-white/80 sm:text-lg">{t.overview}</p>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Outside the change above, so the buttons never vanish while a slide turns. */}
        <div className="mt-7 flex flex-wrap gap-3">
          <HoverLink href={`/title/${t.id}`} className="btn-light px-6 py-3 text-base">
            <Play className="size-5 fill-current" /> Where to watch
          </HoverLink>
          <HoverLink href={`/title/${t.id}`} className="btn-ghost px-6 py-3 text-base">
            <Info className="size-5" /> Details
          </HoverLink>
        </div>

        <div className="mt-10 flex items-center gap-4">
          <div className="flex flex-1 gap-2" role="tablist" aria-label="Choose slide">
            {slides.map((s, n) => (
              <button
                key={s.id}
                role="tab"
                aria-selected={n === i}
                aria-label={s.name}
                onClick={() => go(n - i)}
                className="group relative h-1 max-w-24 flex-1 overflow-hidden rounded-full bg-white/20 transition-all hover:h-1.5"
              >
                {n === i && (
                  <motion.span
                    key={`${s.id}-${paused}`}
                    className="absolute inset-y-0 left-0 rounded-full bg-white"
                    initial={{ width: paused ? '100%' : '0%' }}
                    animate={{ width: '100%' }}
                    transition={{ duration: paused ? 0 : DURATION / 1000, ease: 'linear' }}
                  />
                )}
                {n < i && <span className="absolute inset-0 bg-white/60" />}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button onClick={() => go(-1)} aria-label="Previous" className="btn-ghost size-11 p-0">
              <ChevronLeft className="size-5" />
            </button>
            <button onClick={() => go(1)} aria-label="Next" className="btn-ghost size-11 p-0">
              <ChevronRight className="size-5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
