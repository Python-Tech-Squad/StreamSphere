'use client';
import { useEffect, useRef, useState } from 'react';
import { animate, motion, useInView } from 'motion/react';

const STAR = 'M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.45L12 17.45 6.2 20.5l1.1-6.45L2.6 9.45l6.5-.95z';
const PARTICLES = 10;

/**
 * A repository's GitHub stars: when it scrolls into view the count runs up from zero while the star fills
 * from the bottom, then a burst of particles pops out of it. Hovering replays the burst.
 */
export function GitHubStars({ count: stars, href }: { count: number | null; href: string }) {
  const count = stars || null; // no count to show yet: just ask for a star
  const ref = useRef<HTMLAnchorElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [shown, setShown] = useState(0);
  const [fill, setFill] = useState(0);
  const [burst, setBurst] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const target = count ?? 0;
    const c = animate(0, 1, {
      duration: 1.2,
      ease: [0.23, 1, 0.32, 1],
      onUpdate: (v) => {
        setFill(v);
        setShown(Math.round(v * target));
      },
      onComplete: () => setBurst((b) => b + 1),
    });
    return () => c.stop();
  }, [inView, count]);

  return (
    <a
      ref={ref}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onMouseEnter={() => fill === 1 && setBurst((b) => b + 1)}
      aria-label={count == null ? 'Star StreamSphere on GitHub' : `StreamSphere has ${count} stars on GitHub. Star it`}
      className="group relative isolate inline-flex items-center gap-2 rounded-full bg-white/[0.08] py-2 pr-5 pl-3 text-sm font-bold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.45),inset_0_-1px_0_rgb(255_255_255/0.1),inset_0_0_0_1px_rgb(255_255_255/0.08),0_10px_28px_-10px_rgb(0_0_0/0.8)] backdrop-blur-xl backdrop-saturate-[1.8] transition-[background-color,transform,box-shadow] duration-200 ease-out hover:bg-white/[0.14] hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.6),inset_0_-1px_0_rgb(255_255_255/0.14),inset_0_0_0_1px_rgb(127_255_0/0.25),0_14px_32px_-10px_rgb(0_0_0/0.85)] active:scale-[0.96]"
    >
      {/* Liquid-glass specular sheen */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-2 top-0 -z-10 h-1/2 rounded-full bg-gradient-to-b from-white/30 to-transparent opacity-80 transition-opacity duration-200 group-hover:opacity-100"
      />
      <span className="relative grid size-6 place-items-center">
        <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
          <defs>
            <clipPath id="gh-star-fill">
              <rect x="0" y={24 * (1 - fill)} width="24" height="24" />
            </clipPath>
          </defs>
          <path d={STAR} fill="none" stroke="#ffd166" strokeWidth="1.6" strokeLinejoin="round" />
          <path d={STAR} fill="#ffd166" clipPath="url(#gh-star-fill)" />
        </svg>
        {burst > 0 &&
          Array.from({ length: PARTICLES }, (_, i) => {
            const angle = (i / PARTICLES) * Math.PI * 2;
            const dist = 18 + (i % 3) * 5;
            return (
              <motion.span
                key={`${burst}-${i}`}
                aria-hidden
                className="absolute size-1.5 rounded-full"
                style={{ background: i % 2 ? '#ffd166' : '#7fff00' }}
                initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, scale: 0, opacity: 0 }}
                transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
              />
            );
          })}
      </span>
      <span className="tabular-nums">{count == null ? 'Star' : shown.toLocaleString('en-IN')}</span>
      <span className="font-medium text-white/60 transition-colors group-hover:text-white">on GitHub</span>
    </a>
  );
}
