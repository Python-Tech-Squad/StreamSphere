'use client';
import Link from 'next/link';
import { motion } from 'motion/react';

/**
 * iOS-style segmented control built from links, with a sliding thumb. `preload` fetches the whole page behind every link
 * ahead of time, so switching needs no waiting; use it for a few small pages only.
 */
export function Segmented({
  id,
  items,
  preload,
}: {
  id: string;
  items: { href: string; label: string; active: boolean }[];
  preload?: boolean;
}) {
  return (
    <div className="inline-flex rounded-full border border-line bg-surface-2 p-1">
      {items.map((it) => (
        <Link
          key={it.href}
          href={it.href}
          prefetch={preload || undefined}
          scroll={false}
          className="relative rounded-full px-4 py-1.5 text-sm font-bold max-[359px]:px-3"
        >
          {it.active && (
            <motion.span
              layoutId={`seg-${id}`}
              className="absolute inset-0 rounded-full bg-white shadow"
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            />
          )}
          <span className={`relative transition-colors ${it.active ? 'text-black' : 'text-muted hover:text-white'}`}>{it.label}</span>
        </Link>
      ))}
    </div>
  );
}
