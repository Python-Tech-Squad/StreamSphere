'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useRef } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react';
import { ArrowRight, ChevronLeft, ChevronRight, Star, Tv } from 'lucide-react';
import { providerLogoUrl } from '@/lib/providerLogos';
import type { TitleCard as T } from '@/lib/types';

const SPRING = { stiffness: 260, damping: 22, mass: 0.6 };

/** A streaming service's real logo (catalog logo or official app icon); a neutral TV icon if none is known. */
export function ProviderLogo({ p, size = 20 }: { p: { name: string; logoUrl: string | null }; size?: number }) {
  const src = providerLogoUrl(p);
  const radius = Math.max(4, Math.round(size * 0.24));
  return src ? (
    <Image
      src={src}
      alt={p.name}
      title={p.name}
      width={size}
      height={size}
      sizes={`${size * 2}px`}
      className="shrink-0 bg-white object-cover ring-1 ring-white/10"
      style={{ width: size, height: size, borderRadius: radius }}
    />
  ) : (
    <span
      title={p.name}
      role="img"
      aria-label={p.name}
      className="grid shrink-0 place-items-center bg-surface-3 text-muted ring-1 ring-white/10"
      style={{ width: size, height: size, borderRadius: radius }}
    >
      <Tv style={{ width: size * 0.55, height: size * 0.55 }} aria-hidden />
    </span>
  );
}

export function Rating({ value, className = '' }: { value: number | null; className?: string }) {
  if (value == null) return null;
  return (
    <span className={`inline-flex items-center gap-1 font-bold text-gold ${className}`}>
      <Star className="size-3.5 fill-current" aria-hidden />
      {value.toFixed(1)}
    </span>
  );
}

/** Poster card with 3D tilt, moving glare and a details panel that slides up on hover. */
export function TitleCard({ t, priority = false }: { t: T; priority?: boolean }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rx = useSpring(useTransform(py, [0, 1], [7, -7]), SPRING);
  const ry = useSpring(useTransform(px, [0, 1], [-9, 9]), SPRING);
  const gx = useTransform(px, (v) => `${v * 100}%`);
  const gy = useTransform(py, (v) => `${v * 100}%`);
  const glare = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, rgba(255,255,255,0.22), transparent 55%)`;

  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return; // no tilt work on touch scrolling
    const r = ref.current!.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
  };
  const leave = () => {
    px.set(0.5);
    py.set(0.5);
  };

  return (
    <motion.div style={{ perspective: 900 }} whileHover="hover" initial="rest" animate="rest" className="w-full">
      <Link ref={ref} href={`/title/${t.id}`} onPointerMove={move} onPointerLeave={leave} className="group block outline-none">
        <motion.div
          style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}
          variants={{ rest: { scale: 1, y: 0 }, hover: { scale: 1.04, y: -6 } }}
          transition={{ type: 'spring', stiffness: 300, damping: 24 }}
          className="relative aspect-[2/3] overflow-hidden rounded-[var(--radius-card)] bg-surface-2 shadow-[0_20px_40px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/[0.06] group-focus-visible:ring-2 group-focus-visible:ring-primary"
        >
          {t.posterUrl ? (
            <img
              src={t.posterUrl}
              alt={t.name}
              loading={priority ? 'eager' : 'lazy'}
              decoding="async"
              width={210}
              height={315}
              className="h-full w-full object-cover"
              draggable={false}
            />
          ) : (
            <div className="grid h-full place-items-center p-3 text-center text-sm font-bold text-muted">{t.name}</div>
          )}
          <motion.div
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            style={{ background: glare }}
          />
          <motion.div
            variants={{ rest: { opacity: 0, y: 16 }, hover: { opacity: 1, y: 0 } }}
            transition={{ duration: 0.3, ease: [0.25, 0.1, 0.25, 1] }}
            className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent p-3 pt-12"
          >
            <div className="flex items-center gap-2 text-xs font-bold">
              <Rating value={t.rating} />
              {t.year && <span className="text-white/70">{t.year}</span>}
              <span className="text-white/70">{t.type === 'SERIES' ? 'Series' : 'Movie'}</span>
            </div>
            <div className="mt-2 flex items-center gap-1">
              {t.providers.slice(0, 4).map((p) => (
                <ProviderLogo key={p.id} p={p} size={22} />
              ))}
              <ArrowRight className="ml-auto size-4 text-white" aria-hidden />
            </div>
          </motion.div>
        </motion.div>
        <p className="mt-3 truncate text-[15px] font-bold tracking-tight">{t.name}</p>
      </Link>
    </motion.div>
  );
}

function useRowScroll() {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: 'smooth' });
  return { ref, scroll };
}

function RowHeader({ title, href, eyebrow }: { title: string; href?: string; eyebrow?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-1 text-xs font-extrabold uppercase tracking-[0.18em] text-primary-text">{eyebrow}</p>}
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-[28px]">{title}</h2>
      </div>
      {href && (
        <Link
          href={href}
          className="group inline-flex shrink-0 items-center gap-1 text-sm font-bold text-muted transition hover:text-white"
        >
          See all <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

function ScrollButtons({ scroll }: { scroll: (d: number) => void }) {
  return (
    <>
      {[-1, 1].map((d) => (
        <button
          key={d}
          onClick={() => scroll(d)}
          aria-label={d < 0 ? 'Scroll left' : 'Scroll right'}
          className={`glass absolute top-[38%] z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full opacity-0 transition-all duration-300 hover:scale-110 group-hover/row:opacity-100 md:grid ${d < 0 ? 'left-1' : 'right-1'}`}
        >
          {d < 0 ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
        </button>
      ))}
    </>
  );
}

const reveal = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.6, ease: [0.25, 0.1, 0.25, 1] as const },
};

export function Row({ title, items, href, eyebrow }: { title: string; items: T[]; href?: string; eyebrow?: string }) {
  const { ref, scroll } = useRowScroll();
  if (!items.length) return null;
  return (
    <motion.section {...reveal} className="shell mb-12">
      <RowHeader title={title} href={href} eyebrow={eyebrow} />
      <div className="group/row relative">
        <ScrollButtons scroll={scroll} />
        <div
          ref={ref}
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-4 pt-2 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:-mx-10 lg:scroll-px-10 lg:px-10"
        >
          {items.map((t) => (
            <div key={t.id} className="w-36 shrink-0 snap-start sm:w-44 lg:w-48">
              <TitleCard t={t} />
            </div>
          ))}
        </div>
      </div>
    </motion.section>
  );
}

/** Top-10 row: oversized outlined rank numbers behind each poster. */
export function RankedRow({ title, items }: { title: string; items: T[] }) {
  const { ref, scroll } = useRowScroll();
  if (!items.length) return null;
  return (
    <motion.section {...reveal} className="shell mb-12">
      <RowHeader title={title} eyebrow="Right now" />
      <div className="group/row relative">
        <ScrollButtons scroll={scroll} />
        <div
          ref={ref}
          className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-4 pt-2 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10"
        >
          {items.slice(0, 10).map((t, i) => (
            <div key={t.id} className="flex shrink-0 snap-start items-end">
              <span
                aria-hidden
                className="-mr-2 mb-10 select-none text-[120px] font-extrabold leading-[0.8] tracking-tighter text-transparent sm:text-[150px]"
                style={{ WebkitTextStroke: '2px rgba(255,255,255,0.35)' }}
              >
                {i + 1}
              </span>
              <div className="relative w-32 sm:w-40">
                <TitleCard t={t} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </motion.section>
  );
}

export function Grid({ items }: { items: T[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {items.map((t, i) => (
        <motion.div
          key={t.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(i, 12) * 0.035, duration: 0.45, ease: [0.25, 0.1, 0.25, 1] }}
        >
          <TitleCard t={t} priority={i < 6} />
        </motion.div>
      ))}
    </div>
  );
}
