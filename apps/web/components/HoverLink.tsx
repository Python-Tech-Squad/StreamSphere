'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

const INTENT = 90; // ms; passing over a link on the way to something else loads nothing

/**
 * A link that loads its whole page as soon as the pointer rests on it, so the click has little or nothing to wait for.
 * `lazy` loads nothing before that; use it where many links come into view while scrolling.
 */
export function HoverLink({
  lazy,
  onPointerEnter,
  onPointerLeave,
  onPointerDown,
  ...props
}: React.ComponentProps<typeof Link> & { lazy?: boolean }) {
  const [near, setNear] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <Link
      {...props}
      prefetch={near || (lazy ? false : undefined)}
      onPointerEnter={(e) => {
        onPointerEnter?.(e);
        if (e.pointerType === 'mouse') timer.current = setTimeout(() => setNear(true), INTENT);
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        clearTimeout(timer.current);
      }}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        setNear(true); // fingers do not hover: this is a head start of a tap's length
      }}
    />
  );
}
