'use client';
import { useState } from 'react';

/**
 * Round badge that flips on hover (or tap/Enter on touch and keyboard) to reveal the developer's photo.
 * Front: the developer icon in the brand green. Back: the photo.
 */
export function FlipAvatar({ photo, name, size = 104 }: { photo: string; name: string; size?: number }) {
  const [flipped, setFlipped] = useState(false);
  const face = 'absolute inset-0 grid place-items-center rounded-full [backface-visibility:hidden]';
  return (
    <button
      type="button"
      onClick={() => setFlipped((f) => !f)}
      aria-pressed={flipped}
      aria-label={flipped ? `Hide photo of ${name}` : `Show photo of ${name}`}
      className="group/flip relative rounded-full [perspective:800px]"
      style={{ width: size, height: size }}
    >
      <span
        className={`relative block size-full rounded-full transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] [transform-style:preserve-3d] group-hover/flip:[transform:rotateY(180deg)] ${
          flipped ? '[transform:rotateY(180deg)]' : ''
        }`}
      >
        <span className={`${face} bg-gradient-to-br from-[#1b2a0c] to-[#0b0b0c] ring-2 ring-[#7fff00]/60`}>
          <span
            aria-hidden
            className="block size-[62%] bg-[#7fff00]"
            style={{
              maskImage: 'url(/icons/developer.svg)',
              WebkitMaskImage: 'url(/icons/developer.svg)',
              maskSize: 'contain',
              WebkitMaskSize: 'contain',
              maskRepeat: 'no-repeat',
              WebkitMaskRepeat: 'no-repeat',
              maskPosition: 'center',
              WebkitMaskPosition: 'center',
            }}
          />
        </span>
        <span className={`${face} overflow-hidden ring-2 ring-[#7fff00] [transform:rotateY(180deg)]`}>
          <img src={photo} alt={name} width={size} height={size} loading="lazy" className="size-full object-cover" />
        </span>
      </span>
    </button>
  );
}
