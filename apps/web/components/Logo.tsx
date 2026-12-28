import { useId } from 'react';
import { preload } from 'react-dom';

/**
 * StreamSphere logo: three identical streams woven into a sphere; the gap they leave in the middle is a play button.
 * The artwork is /logo-mark.webp. The mask is one stream's centre line, repeated every 120 degrees, so the streams can
 * draw themselves in (see "Logo" in globals.css).
 */
const MARK = '/logo-mark.webp';
const STREAM =
  'M17.3 73.1C12.6 66.2 9.9 58.1 10.0 49.7C10.1 41.3 12.7 33.2 17.7 26.4C22.6 19.7 29.5 14.6 37.5 12.0C41.1 10.8 44.9 9.8 48.7 9.4C51.1 9.1 53.5 9.1 55.9 9.5C57.4 9.8 58.9 10.4 60.3 11.2C61.2 11.8 62.1 12.6 62.9 13.5C63.7 14.4 64.3 15.4 64.9 16.5C65.5 17.7 65.9 18.9 66.3 20.2C66.8 22.0 67.1 23.8 67.4 25.7C67.9 30.1 68.0 34.5 68.0 39.0L68.0 88.9';

export function LogoMark({ className = '' }: { className?: string }) {
  const id = useId();
  preload(MARK, { as: 'image' });
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={`logo-mark shrink-0 ${className}`}>
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
        {[60, 180, 300].map((deg) => (
          <path key={deg} d={STREAM} transform={`rotate(${deg} 50 50)`} pathLength={1} fill="none" stroke="#fff" strokeWidth={18} />
        ))}
      </mask>
      <g mask={`url(#${id})`}>
        <image href={MARK} width="100" height="100" />
      </g>
    </svg>
  );
}

/** Symbol + wordmark, for dark backgrounds. */
export function Logo() {
  return (
    <span className="logo inline-flex items-center gap-2">
      <LogoMark className="size-7 sm:size-8" />
      <span className="font-logo text-2xl leading-none font-bold text-text italic">
        Stream<span className="text-primary-text">Sphere</span>
      </span>
    </span>
  );
}
