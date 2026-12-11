import { UserRound } from 'lucide-react';

/** Profile picture: the Google photo when there is one, otherwise a neutral person icon (no letter tiles). */
export function Avatar({ src, name, size = 36, className = '' }: { src?: string | null; name: string; size?: number; className?: string }) {
  return src ? (
    <img
      src={src}
      alt={name}
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className={`shrink-0 rounded-full object-cover ring-2 ring-white/15 ${className}`}
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      role="img"
      aria-label={name}
      className={`grid shrink-0 place-items-center rounded-full bg-surface-3 text-muted ring-1 ring-white/10 ${className}`}
      style={{ width: size, height: size }}
    >
      <UserRound style={{ width: size * 0.55, height: size * 0.55 }} aria-hidden />
    </span>
  );
}
