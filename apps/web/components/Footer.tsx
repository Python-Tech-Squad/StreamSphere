import Link from 'next/link';
import { FeatureStack } from './FeatureStack';
import { PixelMosaic } from './PixelMosaic';
import { DEVELOPER, DeveloperCard } from './DeveloperCard';
import { providerLogoUrl } from '@/lib/providerLogos';
import Image from 'next/image';
import { LANGS } from '@/lib/types';

const REPO = 'https://github.com/Python-Tech-Squad/StreamSphere';

type L = { label: string; href: string; external?: boolean };
const COLUMNS: { title: string; links: L[] }[] = [
  {
    title: 'Directory',
    links: [
      { label: 'Browse everything', href: '/search' },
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
    title: 'Help & policies',
    links: [
      { label: 'FAQ', href: '/faq' },
      { label: 'Reviews', href: '/reviews' },
      { label: 'Terms of Use', href: '/terms' },
      { label: 'Privacy Policy', href: '/privacy' },
    ],
  },
  {
    title: 'Data sources',
    links: [
      { label: 'TMDB', href: 'https://www.themoviedb.org', external: true },
      { label: 'TVmaze', href: 'https://www.tvmaze.com', external: true },
      { label: 'OMDb', href: 'https://www.omdbapi.com', external: true },
      { label: 'JustWatch', href: 'https://www.justwatch.com', external: true },
    ],
  },
];

const BONE = '#ecebe6';

const GREEN = '#3d7a00'; // logo green, readable on the light panel

/** Streaming platforms shown in the looping logo strip (official app icons via lib/providerLogos). */
const PLATFORMS = [
  'Netflix',
  'Prime Video',
  'JioHotstar',
  'SonyLIV',
  'ZEE5',

  'Apple TV',
  'YouTube',
  'MX Player',
  'aha',
  'Sun NXT',
  'hoichoi',
  'Discovery+',
  'Crunchyroll',
  'MUBI',
  'Lionsgate Play',
  'Eros Now',
  'ShemarooMe',
];

function PlatformLoop() {
  const items = PLATFORMS.map((name) => ({ name, src: providerLogoUrl({ name, logoUrl: null }) })).filter(
    (p): p is { name: string; src: string } => !!p.src,
  );
  return (
    <div className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]">
      {/* The list is rendered twice and shifted by half its width, so the loop is seamless. Hover pauses it. */}
      <ul className="animate-marquee flex w-max gap-3 py-2 motion-reduce:animate-none">
        {[...items, ...items].map((p, i) => (
          <li key={`${p.name}-${i}`} aria-hidden={i >= items.length}>
            <span
              title={p.name}
              className="group/logo flex items-center gap-2.5 rounded-2xl border border-black/[0.07] bg-white/40 py-2 pr-4 pl-2 grayscale opacity-55 transition-[filter,opacity,transform,background-color] duration-200 ease-out hover:-translate-y-0.5 hover:bg-white hover:opacity-100 hover:grayscale-0"
            >
              <Image src={p.src} alt="" width={32} height={32} sizes="64px" className="size-8 rounded-lg bg-white object-cover" />
              <span className="text-sm font-bold whitespace-nowrap text-[#3a3935] group-hover/logo:text-[#0b0b0c]">{p.name}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const ICON = (domain: string) =>
  `https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${domain}&size=128`;

/** Attribution and licence, shown as logo badges. Each title carries the full attribution text. */
const BADGES = [
  {
    label: 'TMDB',
    note: 'This product uses the TMDB API but is not endorsed or certified by TMDB.',
    href: 'https://www.themoviedb.org',
    icon: ICON('www.themoviedb.org'),
  },
  { label: 'TVmaze', note: 'TV data © TVmaze, licensed CC BY-SA 4.0.', href: 'https://www.tvmaze.com', icon: ICON('www.tvmaze.com') },
  { label: 'JustWatch', note: 'Streaming availability via JustWatch.', href: 'https://www.justwatch.com', icon: ICON('www.justwatch.com') },
  {
    label: 'CC BY-SA',
    note: 'TVmaze data licence: Creative Commons Attribution-ShareAlike 4.0.',
    href: 'https://creativecommons.org/licenses/by-sa/4.0/',
    icon: ICON('creativecommons.org'),
  },
  {
    label: 'MIT License',
    note: 'StreamSphere is open source under the MIT License.',
    href: `${REPO}/blob/main/LICENSE`,
    icon: ICON('opensource.org'),
  },
];

function FooterLink({ l }: { l: L }) {
  const cls =
    'group inline-flex items-center gap-1 py-0.5 text-[15px] leading-snug font-medium text-[#55534e] transition-colors duration-150 ease-out hover:text-[#3d7a00]';
  return l.external ? (
    <a href={l.href} target="_blank" rel="noopener noreferrer" className={cls}>
      {l.label}
      <span
        aria-hidden
        className="text-xs opacity-50 transition-[transform,opacity] duration-150 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
      >
        ↗
      </span>
    </a>
  ) : (
    <Link href={l.href} className={cls}>
      {l.label}
    </Link>
  );
}

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="relative mt-16 font-logo [&_:focus-visible]:outline-[#0b0b0c]">
      {/* Pixel dissolve: soft haze out of the page, then squares melting into the panel along a curve */}
      <div aria-hidden className="relative" style={{ background: 'linear-gradient(to bottom, #000 0%, #141415 45%, #18181a 100%)' }}>
        <PixelMosaic className="h-[260px] sm:h-[340px] lg:h-[440px]" />
        {/* Fades the very top so the mosaic starts inside the page's darkness */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-black to-transparent" />
      </div>

      <div style={{ background: BONE }} className="-mt-px text-[#0b0b0c]">
        {/* Supported platforms, looping */}
        <div className="pt-8">
          <PlatformLoop />
        </div>

        {/* Tagline + stacked feature cards */}
        <div className="shell grid overflow-x-clip items-center gap-10 pt-10 pb-12 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="font-logo max-w-lg text-4xl leading-[1.1] font-bold text-[#2a2926] italic sm:text-5xl">
              30+ streaming apps, one search. Find where to watch in India.
            </p>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#6b6962]">
              Search once to see which apps list a title, with your watchlist and watch history alongside.
            </p>
          </div>
          <FeatureStack />
        </div>

        <div className="shell grid gap-12 border-t border-black/10 pt-12 pb-14 lg:grid-cols-[1.1fr_2fr] lg:gap-0">
          {/* Developer */}
          <div className="lg:border-r lg:border-black/10 lg:pr-12">
            <DeveloperCard />
          </div>

          {/* Link columns */}
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:pl-14">
            {COLUMNS.map((c) => (
              <div key={c.title}>
                <h2 className="text-[17px] font-bold tracking-[-0.02em]">{c.title}</h2>
                <ul className="mt-4 space-y-1.5">
                  {c.links.map((l) => (
                    <li key={l.label}>
                      <FooterLink l={l} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            <div className="col-span-2 sm:col-span-3">
              <h2 className="text-[17px] font-bold tracking-[-0.02em]">Languages</h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {Object.entries(LANGS).map(([code, name]) => (
                  <li key={code}>
                    <Link
                      href={`/search?lang=${code}`}
                      className="inline-block rounded-full border border-black/10 bg-white/40 px-3.5 py-1.5 text-sm font-medium text-[#3a3935] transition-[background-color,color,border-color,transform] duration-150 ease-out hover:border-[#3d7a00]/40 hover:bg-white hover:text-[#3d7a00] active:scale-[0.97]"
                    >
                      {name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </div>

        {/* Data sources and licence, as logo badges */}
        <div className="shell flex flex-wrap items-center gap-2 pt-2">
          {BADGES.map((b) => (
            <a
              key={b.label}
              href={b.href}
              target="_blank"
              rel="noopener noreferrer"
              title={b.note}
              aria-label={b.note}
              className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/50 py-1 pr-3.5 pl-1 text-xs font-bold text-[#3a3935] transition-[background-color,color,border-color] duration-150 ease-out hover:border-[#3d7a00]/40 hover:bg-white hover:text-[#3d7a00]"
            >
              <Image src={b.icon} alt="" width={22} height={22} sizes="44px" className="size-[22px] rounded-full bg-white object-cover" />
              {b.label}
            </a>
          ))}
        </div>

        {/* Giant wordmark — "Sphere" in the logo's green */}
        <div aria-hidden className="shell select-none pt-4">
          <p className="flex items-center justify-center gap-[0.12em] text-[clamp(3rem,13.5vw,13rem)] font-logo leading-[1.15] font-bold text-[#dddbd3] italic">
            <span>
              Stream<span className="text-[#bfe59a]">Sphere</span>
            </span>
          </p>
        </div>

        {/* Bottom line: copyright left, builder right */}
        <div className="shell flex flex-col gap-2 py-6 text-[13px] text-[#6b6962] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year}{' '}
            <strong className="font-extrabold tracking-[-0.02em]" style={{ color: GREEN }}>
              StreamSphere
            </strong>
          </p>
          <p>
            Built with <span className="text-[#d4183d]">♥</span> by{' '}
            <a
              href={DEVELOPER.socials.github}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: GREEN }}
              className="font-bold underline-offset-4 hover:underline"
            >
              {DEVELOPER.name}
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
