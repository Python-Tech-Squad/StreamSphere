import Link from 'next/link';

/**
 * Streaming services' own wordmarks in one colour (public/wordmarks, from the public-domain files on Wikimedia Commons).
 * The logos belong to their owners; they are used only to say which service is meant. [name pattern, file, width, height,
 * colour of its app icon]
 */
const MARKS: [RegExp, string, number, number, string][] = [
  [/^netflix$/i, 'netflix', 310, 84, '#e50914'],
  [/^(amazon )?prime video$/i, 'prime-video', 286, 90, '#0779ff'],
  [/^((jio|disney\+ )?hotstar)$/i, 'jiohotstar', 315, 83, '#1b1a7f'],
  [/^sony ?liv$/i, 'sonyliv', 179, 145, '#4a1a9e'],
  [/^zee5$/i, 'zee5', 179, 145, '#7a2bd0'],
  [/^apple tv\+?$/i, 'apple-tv', 236, 110, '#3a3a40'],
  [/^youtube$/i, 'youtube', 341, 76, '#ff0000'],
  [/^mx player$/i, 'mx-player', 325, 79, '#2f7fe6'],
  [/^aha$/i, 'aha', 221, 117, '#f46c33'],
  [/^discovery ?\+$/i, 'discovery-plus', 371, 69, '#2175d9'],
  [/^crunchyroll$/i, 'crunchyroll', 401, 64, '#ff5e00'],
  [/^mubi$/i, 'mubi', 293, 88, '#001489'],
  [/^tata play$/i, 'tata-play', 472, 55, '#e3007f'],
  [/^manoramamax$/i, 'manorama-max', 560, 46, '#2f1f66'],
  [/^plex$/i, 'plex', 237, 109, '#ebaf00'],
  [/^tubi( tv)?$/i, 'tubi', 298, 87, '#7408ff'],
  [/^curiosity ?stream$/i, 'curiosity-stream', 277, 95, '#f5b335'],
];

const find = (name: string) => MARKS.find(([re]) => re.test(name.trim()));

/** The service's own colour, for the services that have a wordmark here. */
export const brandOf = (name: string) => find(name)?.[4];

/** Two catalog names for one service, such as "Prime Video" and "Amazon Prime Video". */
export const sameMark = (a: string, b: string) => !!find(a) && find(a) === find(b);

/** The logo in the text colour around it. All logos cover about the same area, so none looks bigger than the next. */
export function Wordmark({ name, scale = 0.4 }: { name: string; scale?: number }) {
  const mark = find(name);
  if (!mark) return <span className="text-lg leading-tight font-extrabold tracking-tight">{name}</span>;
  const [, file, w, h] = mark;
  const mask = `url(/wordmarks/${file}.webp) center / 100% 100% no-repeat`;
  return (
    <span
      role="img"
      aria-label={name}
      className="block max-w-full shrink-0 bg-current"
      style={{ width: w * scale, aspectRatio: `${w} / ${h}`, mask, WebkitMask: mask }}
    />
  );
}

/** Best known in India first. */
const LOOP = [
  'Netflix',
  'Prime Video',
  'JioHotstar',
  'SonyLIV',
  'ZEE5',
  'Apple TV',
  'YouTube',
  'MX Player',
  'aha',
  'Discovery+',
  'Crunchyroll',
  'MUBI',
  'Tata Play',
  'ManoramaMAX',
  'Plex',
  'Tubi',
  'Curiosity Stream',
];

/** Endless strip of wordmarks. The list is there twice and moves by half its width, so the loop has no seam. */
export function WordmarkLoop({ href }: { href?: (name: string) => string }) {
  return (
    <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
      <ul className="animate-marquee flex w-max items-center">
        {[...LOOP, ...LOOP].map((name, i) => {
          const copy = i >= LOOP.length;
          return (
            <li key={i} aria-hidden={copy} className="px-6 sm:px-8">
              {href ? (
                <Link
                  href={href(name)}
                  prefetch={false}
                  tabIndex={copy ? -1 : undefined}
                  className="block py-3 opacity-80 transition-opacity duration-200 hover:opacity-100"
                >
                  <Wordmark name={name} scale={0.36} />
                </Link>
              ) : (
                <span className="block py-3">
                  <Wordmark name={name} scale={0.36} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
