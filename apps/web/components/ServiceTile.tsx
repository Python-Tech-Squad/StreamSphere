'use client';
import { useState } from 'react';
import Image from 'next/image';
import { Check } from 'lucide-react';
import { providerLogoUrl } from '@/lib/providerLogos';
import type { ProviderLite } from '@/lib/types';
import { brandOf, Wordmark } from './Wordmark';

/** The background colour of an app icon, read just inside its edge. Black icons give their strongest colour instead. */
function iconColor(img: HTMLImageElement): string | null {
  const S = 24;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, S, S);
  const { data } = ctx.getImageData(0, 0, S, S);
  const count = new Map<number, { n: number; sum: number[] }>();
  let vivid = { score: 0, rgb: [0, 0, 0] };
  for (let y = 1; y < S - 1; y++)
    for (let x = 1; x < S - 1; x++) {
      const i = (y * S + x) * 4;
      if (data[i + 3] < 200) continue;
      const rgb = [data[i], data[i + 1], data[i + 2]];
      const score = Math.max(...rgb) - Math.min(...rgb);
      if (score > vivid.score) vivid = { score, rgb };
      if (x > 2 && x < S - 3 && y > 2 && y < S - 3) continue; // only the rim is background
      const key = (rgb[0] >> 5) * 64 + (rgb[1] >> 5) * 8 + (rgb[2] >> 5);
      const g = count.get(key) ?? { n: 0, sum: [0, 0, 0] };
      count.set(key, { n: g.n + 1, sum: g.sum.map((v, k) => v + rgb[k]) });
    }
  const top = [...count.values()].sort((a, b) => b.n - a.n)[0];
  if (!top) return null;
  let rgb = top.sum.map((v) => v / top.n);
  if (Math.max(...rgb) < 48) rgb = vivid.score > 90 ? vivid.rgb : [58, 58, 64];
  return `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}

/** Black or white, whichever reads better on the colour. White wins close calls, as in the brands' own logos. */
function inkOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.36 ? '#0b0b0c' : '#fff';
}

/**
 * One streaming service to pick. Hovered, the logo shows its official colours. Picked, the tile takes the app's own colour and its corner bends inwards around the tick.
 * The bent shape is two rounded boxes that overlap in an L, plus the round piece that fills their inner corner.
 */
export function ServiceTile({ p, on, onClick }: { p: ProviderLite; on: boolean; onClick: () => void }) {
  const brand = brandOf(p.name);
  const icon = brand ? null : providerLogoUrl(p);
  const [broken, setBroken] = useState(false); // the icon did not load: show the first letter, not an empty box
  const [color, setColor] = useState(brand ?? '#3a3a40');
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`service-tile group relative isolate grid min-h-28 rounded-[20px] p-4 transition-[color,transform] duration-200 ease-out active:scale-[0.97] ${on ? '' : 'text-white/75 hover:text-white'}`}
      style={on ? { color: inkOn(color) } : undefined}
    >
      <span
        aria-hidden
        className={`absolute inset-0 -z-10 rounded-[20px] border border-line bg-surface-2 transition-[opacity,border-color] duration-200 group-hover:border-white/25 ${on ? 'opacity-0' : ''}`}
      />
      <span
        aria-hidden
        className={`absolute inset-0 -z-10 transition-opacity duration-200 ease-out ${on ? '' : 'opacity-0'}`}
        style={{ '--c': color } as React.CSSProperties}
      >
        <span className="absolute inset-y-0 right-[42px] left-0 rounded-l-[20px] rounded-tr-[16px] bg-(--c)" />
        <span className="absolute inset-x-0 top-[42px] bottom-0 rounded-b-[20px] rounded-tr-[16px] bg-(--c)" />
        <span className="absolute top-[16px] right-[16px] size-[27px] bg-[radial-gradient(circle_at_100%_0,transparent_25.5px,var(--c)_26px)]" />
      </span>
      <span
        aria-hidden
        className={`absolute top-0 right-0 grid size-8 place-items-center rounded-full bg-primary text-on-primary transition-[opacity,transform] duration-200 ease-out ${on ? '' : 'scale-75 opacity-0'}`}
      >
        <Check className="size-4" strokeWidth={3} />
      </span>
      {brand ? (
        <span className="flex min-w-0 items-center justify-center px-[10%]">
          <Wordmark name={p.name} art={!on} />
        </span>
      ) : (
        <span className="flex min-w-0 gap-2 text-left max-sm:flex-col sm:items-center sm:gap-3 sm:pr-3">
          {icon && !broken ? (
            <Image
              src={icon}
              alt=""
              width={44}
              height={44}
              ref={(img) => {
                if (img?.complete && !img.naturalWidth) setBroken(true); // failed before this script ran
              }}
              onError={() => setBroken(true)}
              onLoad={(e) => {
                try {
                  setColor(iconColor(e.currentTarget) ?? color);
                } catch {
                  // the icon's pixels cannot be read: the tile stays grey
                }
              }}
              className="size-9 shrink-0 rounded-[10px] object-cover sm:size-11 sm:rounded-xl bg-white"
            />
          ) : (
            <span
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-white/10 text-lg font-extrabold sm:size-11 sm:rounded-xl"
            >
              {p.name.trim()[0]}
            </span>
          )}
          <span className="line-clamp-3 min-w-0 text-sm sm:text-[15px] leading-tight font-bold">{p.name}</span>
        </span>
      )}
    </button>
  );
}
