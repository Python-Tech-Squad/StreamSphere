'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { useLenis } from 'lenis/react';
import { Segmented } from './Segmented';

const TABS = [
  { href: '/faq', label: 'FAQ' },
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
];
const HEADER = 112; // space kept above a section for the fixed site header

export function InfoTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Help and policies">
      <Segmented id="info" items={TABS.map((t) => ({ ...t, active: path === t.href }))} />
    </nav>
  );
}

/** Section list beside the text. The marker follows the section being read. */
export function Contents({ items }: { items: { id: string; title: string }[] }) {
  const [active, setActive] = useState<string | undefined>(items[0]?.id);
  const lenis = useLenis();

  useEffect(() => {
    const update = () => {
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const passed = items.filter((i) => (document.getElementById(i.id)?.getBoundingClientRect().top ?? Infinity) <= HEADER + 40);
      setActive((atEnd ? items.at(-1) : (passed.at(-1) ?? items[0]))?.id);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [items]);

  function go(e: React.MouseEvent, id: string) {
    const el = document.getElementById(id);
    if (!lenis || !el) return; // without smooth scrolling the link jumps by itself
    e.preventDefault();
    lenis.scrollTo(el, { duration: 0.9 }); // stops below the header, by the section's scroll margin
    history.replaceState(history.state, '', `#${id}`);
  }

  return (
    <nav aria-label="On this page" className="sticky top-28 hidden self-start lg:block">
      <ul className="border-l border-line">
        {items.map(({ id, title }) => (
          <li key={id} className="relative">
            {active === id && (
              <motion.span
                layoutId="contents-marker"
                aria-hidden
                className="absolute inset-y-1 -left-px w-0.5 rounded-full bg-primary"
                transition={{ type: 'spring', duration: 0.4, bounce: 0.1 }}
              />
            )}
            <a
              href={`#${id}`}
              onClick={(e) => go(e, id)}
              aria-current={active === id ? 'location' : undefined}
              className={`block py-2 pl-5 text-[15px] font-semibold transition-colors duration-200 ${active === id ? 'text-text' : 'text-muted hover:text-text'}`}
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
