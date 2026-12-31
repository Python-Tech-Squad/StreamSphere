'use client';
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Play, X } from 'lucide-react';

const youtubeId = (url: string) => url.match(/(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/)([\w-]{11})/)?.[1];

/** Plays the trailer in YouTube's own player. Nothing loads from YouTube before the button is pressed. */
export function Trailer({ url, name }: { url: string; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const id = youtubeId(url);

  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, [open]);

  if (!id)
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="btn-ghost px-6 py-3 text-base">
        Trailer <ExternalLink className="size-4" aria-hidden />
      </a>
    );

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost px-6 py-3 text-base">
        <Play className="size-4 fill-current" aria-hidden /> Trailer
      </button>
      {open && (
        <dialog
          ref={dialog}
          aria-label={`${name} trailer`}
          data-lenis-prevent
          onClose={() => setOpen(false)}
          onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
          className="rise-in m-auto w-[min(64rem,calc(100vw-2rem),calc((100svh-9rem)*16/9))] max-w-none overflow-visible bg-transparent text-text backdrop:bg-black/85"
        >
          <div className="mb-3 flex items-center gap-4">
            <p className="min-w-0 flex-1 truncate text-lg font-extrabold tracking-tight">{name}</p>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Close trailer"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`}
            title={`${name} trailer`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            className="aspect-video w-full rounded-2xl bg-black"
          />
          <p className="mt-3 text-sm font-semibold text-muted">
            Not playing?{' '}
            <a href={url} target="_blank" rel="noopener noreferrer" className="text-white underline underline-offset-4">
              Watch it on YouTube
            </a>
          </p>
        </dialog>
      )}
    </>
  );
}
