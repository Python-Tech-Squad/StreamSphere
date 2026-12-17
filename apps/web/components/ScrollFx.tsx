'use client';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { ArrowUp } from 'lucide-react';
import { useLenis } from 'lenis/react';
import { usePathname } from 'next/navigation';

/** Thin crimson reading-progress bar plus a back-to-top button that appears after scrolling. */
export function ScrollFx() {
  const { scrollYProgress, scrollY } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 30, mass: 0.3 });
  const [show, setShow] = useState(false);
  const lenis = useLenis();

  useEffect(() => scrollY.on('change', (y) => setShow(y > 900)), [scrollY]);

  // Smooth scrolling keeps the old position across client navigations; start each new page at the top.
  const path = usePathname();
  useEffect(() => {
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);
  }, [path]);

  const top = () => (lenis ? lenis.scrollTo(0, { duration: 1.1 }) : window.scrollTo({ top: 0, behavior: 'smooth' }));

  return (
    <>
      <motion.div
        aria-hidden
        style={{ scaleX }}
        className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-primary via-primary-text to-accent2"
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
            className="glass fixed right-5 bottom-6 z-50 grid size-12 place-items-center rounded-full text-white shadow-2xl"
          >
            <ArrowUp className="size-5" aria-hidden />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
