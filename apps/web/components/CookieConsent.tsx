'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { hasAnalytics, setAnalytics } from '@/lib/firebase';

const KEY = 'ss_analytics'; // "yes" or "no"
const OPEN = 'ss:cookie-choice';

/** Asks before any analytics cookie is set. Analytics starts only after "Accept", and stops again after "No thanks". */
export function CookieConsent() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!hasAnalytics) return;
    const show = () => setOpen(true);
    window.addEventListener(OPEN, show);
    const saved = localStorage.getItem(KEY);
    if (saved === 'yes') setAnalytics(true);
    const timer = saved ? undefined : setTimeout(show, 1200); // after the page has settled
    return () => {
      window.removeEventListener(OPEN, show);
      clearTimeout(timer);
    };
  }, []);

  function choose(yes: boolean) {
    localStorage.setItem(KEY, yes ? 'yes' : 'no');
    setAnalytics(yes);
    setOpen(false);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.section
          aria-label="Cookie choice"
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.97, transition: { duration: 0.18 } }}
          transition={{ type: 'spring', duration: 0.6, bounce: 0.2 }}
          className="fixed inset-x-4 bottom-4 z-[55] rounded-[1.75rem] border border-white/12 bg-surface-2 p-6 pt-12 shadow-[0_24px_70px_-10px_#000] sm:right-auto sm:bottom-6 sm:left-6 sm:w-[23rem]"
        >
          <Cookies />
          <h2 className="text-lg font-bold">Can we count your visit?</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-[#c9c9d1]">
            With your OK, Google Analytics shows us which pages people use. Signing in works either way. See our{' '}
            <Link href="/privacy" className="font-semibold text-text underline decoration-primary/60 decoration-2 underline-offset-4">
              Privacy Policy
            </Link>
            .
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => choose(false)} className="btn bg-surface-3 text-text hover:bg-white/15">
              No thanks
            </button>
            <button type="button" onClick={() => choose(true)} className="btn bg-primary text-on-primary hover:bg-primary-strong">
              Accept
            </button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}

export function CookieSettings() {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN))} className="btn-ghost">
      Change my cookie choice
    </button>
  );
}

/** Two cookies in the logo's green, one bitten, with a play button among the chips. */
function Cookies() {
  return (
    <svg viewBox="0 0 120 80" aria-hidden className="absolute -top-9 left-5 h-[4.5rem]">
      <mask id="bite">
        <rect width="120" height="80" fill="#fff" />
        <g fill="#000">
          <circle cx="108" cy="14" r="13" />
          <circle cx="92" cy="6" r="7" />
          <circle cx="116" cy="30" r="6" />
        </g>
      </mask>
      <circle cx="38" cy="40" r="32" fill="#2f5c00" />
      <g fill="#16161b">
        <circle cx="22" cy="28" r="4" />
        <circle cx="18" cy="46" r="3.4" />
        <circle cx="32" cy="58" r="4" />
        <circle cx="38" cy="20" r="3" />
      </g>
      <g mask="url(#bite)">
        <circle cx="80" cy="40" r="37" fill="#16161b" />
        <circle cx="80" cy="40" r="33" fill="#7fff00" />
        <g fill="#214300">
          <path d="M74 31.5v17a2 2 0 0 0 3 1.7l14-8.4a2 2 0 0 0 0-3.5l-14-8.5a2 2 0 0 0-3 1.7Z" />
          <circle cx="62" cy="30" r="4" />
          <circle cx="60" cy="50" r="3.4" />
          <circle cx="78" cy="62" r="4" />
          <circle cx="98" cy="54" r="3.6" />
          <circle cx="78" cy="19" r="3.2" />
        </g>
      </g>
    </svg>
  );
}
