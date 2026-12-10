'use client';
import { ReactLenis } from 'lenis/react';
import { useReducedMotion } from 'motion/react';

/** Inertial page scrolling; switched off for users who prefer reduced motion. */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  if (reduce) return <>{children}</>;
  return (
    <ReactLenis root options={{ lerp: 0.1, smoothWheel: true }}>
      {children}
    </ReactLenis>
  );
}
