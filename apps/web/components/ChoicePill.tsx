'use client';
import { LANGS } from '@/lib/types';
import css from './ChoicePill.module.css';

type Choice = { on: boolean; onClick: () => void };

/** Each language in its own script. */
const NATIVE: Record<string, string> = {
  hi: 'हिंदी',
  en: 'English',
  ta: 'தமிழ்',
  te: 'తెలుగు',
  ml: 'മലയാളം',
  kn: 'ಕನ್ನಡ',
  bn: 'বাংলা',
  mr: 'मराठी',
  ko: '한국어',
  ja: '日本語',
  es: 'Español',
};

/** A language that turns into its own script on hover, on keyboard focus and once picked (fingers do not hover). */
export function LanguagePill({ code, on, onClick }: Choice & { code: string }) {
  const name = LANGS[code] ?? code;
  return (
    <button type="button" aria-pressed={on} aria-label={name} onClick={onClick} className={`${css.pill} ${css.lang}`}>
      {/* Both names share one cell, so the pill is as wide as the longer one and nothing around it moves. */}
      <span aria-hidden className={css.latin}>
        {name}
      </span>
      <span aria-hidden lang={code} className={css.native}>
        {NATIVE[code] ?? name}
      </span>
    </button>
  );
}

/** Accent colour and effect of each genre; the effects are in ChoicePill.module.css. */
const GENRES: Record<string, [color: string, effect: string]> = {
  Action: ['#ff6b2b', 'punch'],
  'Action & Adventure': ['#f59e0b', 'sweep'],
  Adventure: ['#10b981', 'lift'],
  Animation: ['#38bdf8', 'squash'],
  Comedy: ['#facc15', 'bounce'],
  Crime: ['#ef4444', 'split'],
  Documentary: ['#e2e8f0', 'brackets'],
  Drama: ['#a855f7', 'spotlight'],
  Family: ['#fbbf24', 'halo'],
  Fantasy: ['#c084fc', 'shimmer'],
  History: ['#d97706', 'serif'],
  Horror: ['#dc2626', 'shake'],
  Kids: ['#fb7185', 'tilt'],
  Music: ['#ec4899', 'equalizer'],
  Mystery: ['#6366f1', 'focus'],
  News: ['#f43f5e', 'ticker'],
  Reality: ['#f472b6', 'flash'],
  Romance: ['#fb7185', 'aura'],
  'Sci-Fi & Fantasy': ['#22d3ee', 'hologram'],
  'Science Fiction': ['#06b6d4', 'expand'],
  Soap: ['#e879f9', 'swell'],
  'TV Movie': ['#eab308', 'scanlines'],
  Talk: ['#34d399', 'ripple'],
  Thriller: ['#e11d48', 'heartbeat'],
  War: ['#a8a29e', 'lock'],
  'War & Politics': ['#b91c1c', 'underline'],
  Western: ['#ea580c', 'dust'],
};

/** A genre with its own colour and movement. */
export function GenrePill({ name, on, onClick }: Choice & { name: string }) {
  const [color, effect] = GENRES[name] ?? ['#7fff00', 'lift'];
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`${css.pill} ${css.genre} ${css[effect]}`}
      style={{ '--a': color } as React.CSSProperties}
    >
      {/* The hidden copy keeps the width, so a wider font or spacing never pushes the next pill away. */}
      <span aria-hidden className={css.ghost}>
        {name}
      </span>
      <span className={css.text}>{name}</span>
    </button>
  );
}
