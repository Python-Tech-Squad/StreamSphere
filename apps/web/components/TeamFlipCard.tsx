'use client';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { GlyphBackground } from './GlyphBackground';

export interface TeamMember {
  name: string;
  /** GitHub username: shown on hover, and used for the photo and profile link. */
  github: string;
}

const photoOf = (m: TeamMember) => `https://github.com/${m.github}.png?size=96`;

const SHELL =
  'relative isolate flex flex-col overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#0b0b0c] p-7 text-white shadow-[0_30px_60px_-30px_rgb(0_0_0/0.7)] [backface-visibility:hidden] [grid-area:1/1]';

function Avatar({ member, admin = false }: { member: TeamMember; admin?: boolean }) {
  const ring = admin ? 'ring-2 ring-[#7fff00]/70' : 'ring-1 ring-white/15';
  return <img src={photoOf(member)} alt="" className={`size-10 shrink-0 rounded-full bg-white/[0.07] object-cover ${ring}`} />;
}

/** Name and GitHub username share one frame; on hover the frame closes to the middle, swaps the text and opens again. */
function NameSwap({ member, admin = false }: { member: TeamMember; admin?: boolean }) {
  return (
    <span className="name-btn relative h-10 min-w-0 flex-1">
      <span className={`name-txt-box ${admin ? '' : 'name-txt-box--plain'}`}>
        <span className={`name-txt text-[16px] tracking-[0.01em] ${admin ? 'text-white' : 'text-white/90'}`}>{member.name}</span>
        <span className={`name-txt text-[15px] tracking-[0.01em] ${admin ? 'text-[#b6f26b]' : 'text-white/70'}`}>@{member.github}</span>
      </span>
    </span>
  );
}

/**
 * Footer card with two sides. Front: the whole team, one bar per member, the admin first and highlighted;
 * other members link to their GitHub profile.
 * Clicking the admin's bar flips the card to `back` (the full developer card); clicking anywhere outside
 * the card, or pressing Escape, flips it back to the team.
 */
export function TeamFlipCard({ team, admin, members, back }: { team: string; admin: TeamMember; members: TeamMember[]; back: ReactNode }) {
  const [flipped, setFlipped] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const adminRef = useRef<HTMLButtonElement>(null);
  const viaKeyboard = useRef(false);

  useEffect(() => {
    if (!flipped) return;
    const onDown = (e: PointerEvent) => {
      if (!cardRef.current?.contains(e.target as Node)) {
        viaKeyboard.current = false;
        setFlipped(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        viaKeyboard.current = true;
        setFlipped(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [flipped]);

  // For keyboard users, keep focus on the side that is showing (mouse users get no focus ring).
  useEffect(() => {
    if (!viaKeyboard.current) return;
    viaKeyboard.current = false;
    const target = flipped ? backRef.current?.querySelector<HTMLElement>('button, a[href]') : adminRef.current;
    target?.focus({ preventScroll: true });
  }, [flipped]);

  return (
    <div ref={cardRef} className="w-full max-w-xs [perspective:1400px]">
      <div
        className={`grid transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] [transform-style:preserve-3d] motion-reduce:transition-none ${
          flipped ? '[transform:rotateY(180deg)]' : ''
        }`}
      >
        {/* Front: the team */}
        <section aria-label={`${team} team`} inert={flipped} className={SHELL}>
          <GlyphBackground className="-z-10" paused={flipped} />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgb(11_11_12/0.8),rgb(11_11_12/0.35)_75%)]"
          />
          <p className="text-center text-[11px] font-semibold tracking-[0.16em] text-white/60 uppercase">Meet the team</p>
          <p className="mt-1 text-center text-xl font-extrabold tracking-[-0.03em]">{team}</p>

          <ul className="mt-5 space-y-2">
            <li>
              <button
                ref={adminRef}
                type="button"
                onClick={(e) => {
                  viaKeyboard.current = e.detail === 0; // Enter/Space give detail 0
                  setFlipped(true);
                }}
                aria-label={`${admin.name}, team admin. Show full profile`}
                className="group flex w-full items-center gap-3 rounded-2xl bg-[#7fff00]/[0.12] p-2.5 pr-3 text-left ring-1 ring-[#7fff00]/60 backdrop-blur-[2px] transition-[background-color,transform,box-shadow] duration-150 ease-out hover:bg-[#7fff00]/[0.18] hover:shadow-[0_0_24px_-6px_rgb(127_255_0/0.55)] active:scale-[0.98]"
              >
                <span className="relative shrink-0">
                  <Avatar member={admin} admin />
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-[#7fff00] px-1 py-px font-sans text-[8px] leading-none font-extrabold tracking-wide text-black uppercase ring-2 ring-[#0b0b0c]">
                    Admin
                  </span>
                </span>
                <NameSwap member={admin} admin />
              </button>
            </li>
            {members.map((m) => (
              <li key={m.github}>
                <a
                  href={`https://github.com/${m.github}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${m.name} on GitHub (@${m.github})`}
                  className="group flex items-center gap-3 rounded-2xl bg-white/[0.04] p-2.5 pr-3 ring-1 ring-white/10 backdrop-blur-[2px] transition-[background-color,transform] duration-150 ease-out hover:bg-white/[0.07] active:scale-[0.98]"
                >
                  <Avatar member={m} />
                  <NameSwap member={m} />
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* Back: the developer card */}
        <div
          ref={backRef}
          inert={!flipped}
          aria-hidden={!flipped}
          className={`${SHELL} items-center justify-center text-center [transform:rotateY(180deg)]`}
        >
          <GlyphBackground className="-z-10" paused={!flipped} />
          {/* Keeps text readable over the brightest glyphs */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgb(11_11_12/0.75),rgb(11_11_12/0.2)_75%)]"
          />
          {back}
        </div>
      </div>
    </div>
  );
}
