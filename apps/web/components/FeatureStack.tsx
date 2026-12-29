'use client';
import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';

/** Custom duotone symbols, drawn for a 32x32 box: dark strokes with a soft dark fill accent. */
const stroke = { stroke: '#0b1400', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const line = { ...stroke, fill: 'none' } as const;
const tint = 'rgb(11 20 0 / 0.18)';
const SYMBOLS = {
  search: (
    <>
      <rect x="4" y="6" width="17" height="12" rx="2.5" fill={tint} {...stroke} />
      <rect x="8" y="10" width="17" height="12" rx="2.5" fill="#d9ff9e" {...stroke} />
      <circle cx="20" cy="20" r="5" fill="#f4ffe6" {...stroke} />
      <path d="M23.6 23.6 28 28" {...line} />
    </>
  ),
  plans: (
    <>
      <path
        d="M5 10a2 2 0 0 1 2-2h18a2 2 0 0 1 2 2v3a3 3 0 0 0 0 6v3a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-3a3 3 0 0 0 0-6z"
        fill="#d9ff9e"
        {...stroke}
      />
      <path d="M20 8v16" {...line} strokeDasharray="2 2.5" />
      <path d="m9.5 16 2.5 2.5 4.5-5" {...line} />
    </>
  ),
  history: (
    <>
      <path d="M8 4h11a2 2 0 0 1 2 2v21l-7.5-4.5L6 27V6a2 2 0 0 1 2-2z" fill={tint} {...stroke} />
      <circle cx="21.5" cy="20.5" r="7" fill="#f4ffe6" {...stroke} />
      <path d="M21.5 17v3.8l2.4 1.6" {...line} />
    </>
  ),
  private: (
    <>
      <path d="M16 3.5 26 7v8.5c0 6-4.2 10.7-10 13-5.8-2.3-10-7-10-13V7z" fill="#d9ff9e" {...stroke} />
      <rect x="11.5" y="14.5" width="9" height="7" rx="1.6" fill="#0b1400" />
      <path d="M13.3 14.5v-2a2.7 2.7 0 0 1 5.4 0v2" {...line} />
    </>
  ),
};

/** Glossy green tile holding a feature symbol. */
function FeatureIcon({ symbol }: { symbol: keyof typeof SYMBOLS }) {
  return (
    <span className="relative grid size-16 place-items-center overflow-hidden rounded-[1.15rem] bg-[linear-gradient(145deg,#c8ff7a_0%,#7fff00_45%,#4fb300_100%)] shadow-[0_12px_24px_-10px_rgb(79_179_0/0.65),inset_0_1px_0_rgb(255_255_255/0.7),inset_0_-2px_6px_rgb(0_0_0/0.15)]">
      <span aria-hidden className="absolute -top-4 -left-3 h-10 w-16 rotate-[-18deg] rounded-full bg-white/35 blur-md" />
      <svg viewBox="0 0 32 32" className="relative size-9" aria-hidden>
        {SYMBOLS[symbol]}
      </svg>
    </span>
  );
}

const FEATURES = [
  {
    symbol: 'search' as const,
    title: 'One search, every app',
    text: 'Netflix, Prime Video, JioHotstar, SonyLIV, ZEE5 and more — searched together.',
  },
  { symbol: 'plans' as const, title: 'Know what your plans include', text: 'Titles on the services you pay for are marked “Included”.' },
  { symbol: 'history' as const, title: 'Watchlist & history', text: 'Save for later, mark watched, and see your history month by month.' },
  { symbol: 'private' as const, title: 'Private by design', text: 'No ads, and we never track what you watch.' },
];

const SPRING = { type: 'spring', stiffness: 360, damping: 30, mass: 0.8 } as const;

/**
 * A deck of portrait feature cards, fanned slightly to the right. Clicking (or Enter/Space on) the front
 * card throws it to the left and tucks it in at the back, bringing the next card forward. Only transform
 * and opacity animate; reduced motion is respected through the app-wide MotionConfig.
 */
export function FeatureStack() {
  const [order, setOrder] = useState(() => FEATURES.map((_, i) => i));
  const [leaving, setLeaving] = useState(false);
  const frontIdx = order[0];

  return (
    <div className="flex flex-col items-center select-none lg:items-end lg:pr-[92px]">
      <div className="relative h-[330px] w-[250px] -translate-x-9 max-[359px]:scale-[0.85] sm:translate-x-0">
        {FEATURES.map(({ symbol, title, text }, i) => {
          const pos = order.indexOf(i);
          const isFront = pos === 0;
          const throwing = isFront && leaving;
          return (
            <motion.button
              key={title}
              type="button"
              tabIndex={isFront ? 0 : -1}
              aria-hidden={!isFront}
              aria-label={isFront ? `${title}. ${text} Show next feature` : undefined}
              onClick={isFront && !leaving ? () => setLeaving(true) : undefined}
              initial={false}
              animate={
                throwing
                  ? { x: -190, y: 24, rotate: -14, scale: 0.97, opacity: 0.95 }
                  : { x: pos * 20, y: pos * 4, rotate: pos * 4.5, scale: 1 - pos * 0.04, opacity: 1 - pos * 0.12 }
              }
              transition={throwing ? { duration: 0.24, ease: [0.4, 0, 1, 1] } : SPRING}
              onAnimationComplete={() => {
                if (throwing) {
                  setOrder((o) => [...o.slice(1), o[0]]);
                  setLeaving(false);
                }
              }}
              whileTap={isFront && !leaving ? { scale: 0.98 } : undefined}
              style={{ zIndex: throwing ? 50 : FEATURES.length - pos, transformOrigin: 'bottom left' }}
              className={`absolute inset-0 flex flex-col rounded-[1.75rem] border border-black/10 bg-[#f7f6f2] p-6 text-left shadow-[0_24px_50px_-28px_rgb(0_0_0/0.55)] ${
                isFront ? 'cursor-pointer' : 'pointer-events-none'
              }`}
            >
              <span className="flex items-start justify-between">
                <FeatureIcon symbol={symbol} />
                <span className="text-sm font-bold text-[#a3a097] tabular-nums">0{i + 1}</span>
              </span>
              <span className="mt-auto block text-[1.45rem] leading-[1.15] font-bold tracking-[-0.03em]">{title}</span>
              <span className="mt-3 block text-sm leading-relaxed text-[#6b6962]">{text}</span>
              <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#3d7a00]">
                Tap for next <ArrowRight className="size-3.5" aria-hidden />
              </span>
            </motion.button>
          );
        })}
      </div>
      <p className="mt-20 max-[359px]:mt-12 flex items-center gap-2" aria-live="polite">
        <span className="sr-only">
          Feature {frontIdx + 1} of {FEATURES.length}
        </span>
        {FEATURES.map((f, i) => (
          <span
            key={f.title}
            aria-hidden
            className={`h-1.5 rounded-full transition-[width,background-color] duration-300 ease-out ${
              i === frontIdx ? 'w-6 bg-[#3d7a00]' : 'w-1.5 bg-black/15'
            }`}
          />
        ))}
      </p>
    </div>
  );
}
