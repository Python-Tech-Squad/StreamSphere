import Link from 'next/link';
import { ArrowUpRight, Code2, Film, Heart, Search, ShieldCheck, Sparkles, Tv } from 'lucide-react';
import { LANGS } from '@/lib/types';

const REPO = 'https://github.com/Python-Tech-Squad/StreamSphere';

const COLUMNS: { title: string; links: { label: string; href: string; external?: boolean }[] }[] = [
  {
    title: 'Browse',
    links: [
      { label: 'Home', href: '/' },
      { label: 'Search everything', href: '/search' },
      { label: 'Movies', href: '/search?type=MOVIE' },
      { label: 'Series', href: '/search?type=SERIES' },
      { label: 'Top rated', href: '/search?sort=rating' },
      { label: 'New arrivals', href: '/search?sort=newest' },
    ],
  },
  {
    title: 'Your account',
    links: [
      { label: 'Profile & history', href: '/profile' },
      { label: 'Watchlist', href: '/watchlist' },
      { label: 'My services', href: '/onboarding' },
      { label: 'Sign in', href: '/login' },
      { label: 'Create account', href: '/register' },
    ],
  },
  {
    title: 'Project',
    links: [
      { label: 'Source code', href: REPO, external: true },
      { label: 'Report an issue', href: `${REPO}/issues`, external: true },
      { label: 'Documentation', href: `${REPO}/tree/main/docs`, external: true },
      { label: 'API reference', href: `${REPO}/tree/main/docs/api/v1`, external: true },
    ],
  },
  {
    title: 'Data sources',
    links: [
      { label: 'TMDB', href: 'https://www.themoviedb.org', external: true },
      { label: 'TVmaze (CC BY-SA)', href: 'https://www.tvmaze.com', external: true },
      { label: 'JustWatch', href: 'https://www.justwatch.com', external: true },
    ],
  },
];

const FEATURES = [
  { Icon: Search, text: 'One search across every OTT app' },
  { Icon: Tv, text: 'See what your subscriptions already include' },
  { Icon: Heart, text: 'Watchlist and history in one place' },
  { Icon: ShieldCheck, text: 'No ads, no tracking of what you watch' },
];

const STACK = ['Next.js', 'React', 'NestJS', 'PostgreSQL', 'Prisma', 'Tailwind CSS', 'Firebase'];

export function Footer() {
  return (
    <footer className="relative mt-10 overflow-hidden border-t border-line bg-surface/60">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[60rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
      />

      <div className="shell relative py-14">
        <div className="grid gap-12 lg:grid-cols-[1.3fr_2fr]">
          <div>
            <Link href="/" className="text-2xl font-extrabold tracking-tight">
              Stream<span className="text-primary-text">Sphere</span>
            </Link>
            <p className="mt-3 max-w-sm font-medium leading-relaxed text-muted">
              StreamSphere is a content aggregator for India. Search Netflix, Prime Video, JioHotstar, SonyLIV, ZEE5 and more in one place,
              and find out where a movie or show is streaming before you open an app.
            </p>
            <ul className="mt-6 space-y-2.5">
              {FEATURES.map(({ Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-sm font-semibold">
                  <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary-text">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLUMNS.map((c) => (
              <div key={c.title}>
                <h2 className="text-xs font-extrabold tracking-[0.16em] text-text uppercase">{c.title}</h2>
                <ul className="mt-4 space-y-2.5">
                  {c.links.map((l) => (
                    <li key={l.label}>
                      {l.external ? (
                        <a
                          href={l.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group inline-flex items-center gap-1 text-sm font-semibold text-muted transition-colors hover:text-text"
                        >
                          {l.label}
                          <ArrowUpRight
                            className="size-3.5 opacity-50 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                            aria-hidden
                          />
                        </a>
                      ) : (
                        <Link href={l.href} className="text-sm font-semibold text-muted transition-colors hover:text-text">
                          {l.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-extrabold tracking-[0.16em] text-muted uppercase">
            <Film className="size-3.5" aria-hidden /> Browse by language
          </span>
          {Object.entries(LANGS).map(([code, name]) => (
            <Link key={code} href={`/search?lang=${code}`} className="chip text-xs">
              {name}
            </Link>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-extrabold tracking-[0.16em] text-muted uppercase">
            <Code2 className="size-3.5" aria-hidden /> Built with
          </span>
          {STACK.map((s) => (
            <span key={s} className="rounded-full border border-line px-3 py-1 text-xs font-bold text-muted">
              {s}
            </span>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 text-xs font-medium text-muted md:flex-row md:items-center md:justify-between">
          <p className="inline-flex items-center gap-1.5">
            <Sparkles className="size-3.5 text-primary-text" aria-hidden />© {new Date().getFullYear()} StreamSphere · Python Tech Squad ·
            Open source under the MIT licence
          </p>
          <p className="max-w-xl md:text-right">
            This product uses the TMDB API but is not endorsed or certified by TMDB. TV data from TVmaze (CC BY-SA). Availability data from
            JustWatch.
          </p>
        </div>
      </div>
    </footer>
  );
}
