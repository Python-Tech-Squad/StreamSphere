'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp } from 'lucide-react';
import { useLenis } from 'lenis/react';
import { usePathname } from 'next/navigation';

/** Thin reading-progress bar (moved by CSS alone, see `.read-progress`) plus a back-to-top button after scrolling. */
export function ScrollFx() {
  const [show, setShow] = useState(false);
  const lenis = useLenis();

  useEffect(() => {
    const check = () => setShow(window.scrollY > 900);
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);

  // Smooth scrolling keeps the old position across client navigations; start each new page at the top.
  const path = usePathname();
  useEffect(() => {
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);
  }, [path]);

  const top = () => (lenis ? lenis.scrollTo(0, { duration: 1.1 }) : window.scrollTo({ top: 0, behavior: 'smooth' }));

  return (
    <>
      <div
        aria-hidden
        className="read-progress fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-primary via-primary-text to-accent2"
      />
      <AnimatePresence>
        {show && (
          <motion.button
            key="top"
            initial={{ opacity: 0, y: 20, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.85, transition: { duration: 0.15 } }}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.92 }}
            onClick={top}
            aria-label="Back to top"
            className={`fixed right-5 z-50 grid size-12 place-items-center rounded-full border border-white/20 bg-surface-2 text-white shadow-2xl transition-colors hover:bg-surface-3 ${path === '/onboarding' ? 'bottom-28 lg:bottom-6' : 'bottom-6' /* above the Save bar */}`}
          >
            <ArrowUp className="size-5" aria-hidden />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
