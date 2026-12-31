'use client';
import Link from 'next/link';
import { useState } from 'react';
import { motion } from 'motion/react';
import { LinkPending } from './Pending';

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
  // The thumb moves on the click itself and does not wait for the page.
  const current = items.find((it) => it.active)?.href;
  const [choice, setChoice] = useState<{ to: string; from?: string } | null>(null);
  const shown = choice && choice.from === current ? choice.to : current;

  return (
    <div className="inline-flex rounded-full border border-line bg-surface-2 p-1">
      {items.map((it) => (
        <Link
          key={it.href}
          href={it.href}
          prefetch={preload || undefined}
          scroll={false}
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey) setChoice({ to: it.href, from: current });
          }}
          className="relative rounded-full px-4 py-1.5 text-sm font-bold max-[359px]:px-3"
        >
          {it.href === shown && (
            <motion.span
              layoutId={`seg-${id}`}
              className="absolute inset-0 rounded-full bg-white shadow"
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            />
          )}
          <span className={`relative transition-colors ${it.href === shown ? 'text-black' : 'text-muted hover:text-white'}`}>
            {it.label}
          </span>
          <LinkPending />
        </Link>
      ))}
    </div>
  );
}
