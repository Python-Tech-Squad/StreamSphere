/**
 * StreamSphere logo — a combination mark: a negative-space symbol plus the wordmark.
 * The symbol is a sphere with a play button and three "stream" lines cut out of it (even-odd fill),
 * so whatever is behind the logo shows through the cuts. No ids, so it can render many times per page.
 */
const MARK =
  // sphere
  'M16 1a15 15 0 1 0 0 30a15 15 0 1 0 0-30Z' +
  // play button (rounded triangle)
  'M13.2 10.2Q12.6 9.9 12.6 10.6V21.4Q12.6 22.1 13.2 21.8L22.3 16.6Q22.9 16 22.3 15.4Z' +
  // stream lines
  'M5.6 10.9h4.6a0.8 0.8 0 0 1 0 1.6h-4.6a0.8 0.8 0 0 1 0-1.6Z' +
  'M3.8 15.2h6.8a0.8 0.8 0 0 1 0 1.6h-6.8a0.8 0.8 0 0 1 0-1.6Z' +
  'M5.6 19.5h4.6a0.8 0.8 0 0 1 0 1.6h-4.6a0.8 0.8 0 0 1 0-1.6Z';

export function LogoMark({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden className={`shrink-0 ${className}`}>
      <path d={MARK} fillRule="evenodd" fill="currentColor" />
    </svg>
  );
}

/** Symbol + wordmark. `tone="dark"` is for light backgrounds. */
export function Logo({ size = 28, tone = 'light', className = '' }: { size?: number; tone?: 'light' | 'dark'; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={size} className={tone === 'light' ? 'text-primary' : 'text-[#0b0b0c]'} />
      <span
        className={`font-logo leading-none font-bold italic ${tone === 'light' ? 'text-text' : 'text-[#0b0b0c]'}`}
        style={{ fontSize: size * 0.86 }}
      >
        Stream<span className={tone === 'light' ? 'text-primary-text' : 'text-[#3d7a00]'}>Sphere</span>
      </span>
    </span>
  );
}
