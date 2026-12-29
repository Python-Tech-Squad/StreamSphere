'use client';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { Basket, Loupe, Router } from '@lucasmarkes/hairline/react';
import type { ProviderLite } from '@/lib/types';
import { LANGS } from '@/lib/types';
import { ProviderLogo } from './TitleCard';

const EASE = [0.25, 0.1, 0.25, 1] as const;

/** Endless strip of provider logos; pauses on hover. */
export function ProviderMarquee({ providers }: { providers: ProviderLite[] }) {
  const list = providers.filter((p) => p.logoUrl).slice(0, 24);
  if (list.length < 4) return null;
  return (
    <section className="mb-12 border-y border-line bg-surface/60 py-5" aria-label="Supported services">
      <div className="shell mb-3 text-xs font-extrabold uppercase tracking-[0.18em] text-muted">Streaming services you can search</div>
      <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
        <div className="animate-marquee flex w-max gap-3">
          {[...list, ...list].map((p, n) => (
            <Link
              key={`${p.id}-${n}`}
              href={`/search?providers=${p.id}`}
              aria-hidden={n >= list.length}
              tabIndex={n >= list.length ? -1 : 0}
              className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface-2 py-2 pl-2 pr-4 text-sm font-bold transition hover:-translate-y-0.5 hover:border-white/25"
            >
              <ProviderLogo p={p} size={32} />
              {p.name}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const LANG_TINT = ['#7fff00', '#ff9f0a', '#30d158', '#ff375f', '#bf5af2', '#64d2ff', '#ffd60a', '#ac8e68'];

/** Big tappable language tiles. */
export function LanguageTiles() {
  const langs = ['hi', 'ta', 'te', 'ml', 'kn', 'bn', 'mr', 'en'];
  return (
    <section className="shell mb-12">
      <h2 className="mb-4 text-2xl font-extrabold tracking-tight sm:text-[28px]">Watch in your language</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {langs.map((l, n) => (
          <motion.div
            key={l}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: n * 0.04, duration: 0.5, ease: EASE }}
          >
            <Link
              href={`/search?lang=${l}`}
              className="group relative flex h-24 flex-col justify-between overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface-2 p-4 transition-all duration-300 hover:-translate-y-1 hover:border-white/20"
            >
              <span
                className="absolute -right-6 -top-6 size-20 rounded-full opacity-40 blur-2xl transition-opacity duration-300 group-hover:opacity-80"
                style={{ background: LANG_TINT[n] }}
              />
              <span className="relative text-lg font-extrabold tracking-tight">{LANGS[l]}</span>
              <ArrowUpRight className="relative size-4 self-end text-muted transition group-hover:text-white" />
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

const FEATURES = [
  {
    Fig: Loupe,
    title: 'Search many apps at once',
    body: 'Netflix, Prime Video, Hotstar, SonyLIV, Zee5 and dozens more in a single search.',
    href: '/search',
    cta: 'Start searching',
  },
  {
    Fig: Basket,
    title: 'One watchlist for everything',
    body: 'Save titles from any service and see which ones you can already watch.',
    href: '/register',
    cta: 'Create your list',
  },
  {
    Fig: Router,
    title: 'Tuned to what you pay for',
    body: 'Tell us your subscriptions and your feed only shows what you can stream tonight.',
    href: '/register',
    cta: 'Personalise',
  },
];

/** Bento of interactive line figures explaining the product (shown to signed-out visitors). */
export function FeatureBento() {
  return (
    <section className="shell mb-14 grid gap-4 md:grid-cols-3">
      {FEATURES.map(({ Fig, title, body, href, cta }, n) => (
        <motion.div
          key={title}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ delay: n * 0.08, duration: 0.6, ease: EASE }}
          className="group flex flex-col overflow-hidden rounded-[1.75rem] border border-line bg-gradient-to-b from-surface-2 to-surface p-6"
        >
          <Fig theme="dark" intensity={0.7} className="mx-auto w-[clamp(10rem,68%,20rem)] max-w-full" label={title} />
          <h3 className="mt-2 text-xl font-extrabold tracking-tight">{title}</h3>
          <p className="mt-2 flex-1 font-medium leading-relaxed text-muted">{body}</p>
          <Link href={href} className="mt-5 inline-flex items-center gap-1 text-sm font-extrabold text-primary-text">
            {cta} <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        </motion.div>
      ))}
    </section>
  );
}
