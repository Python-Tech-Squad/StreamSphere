'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, ChevronDown, History, LogOut, Settings2, ShieldCheck } from 'lucide-react';
import { Avatar } from './Avatar';

/** Avatar button with a dropdown: profile & history, watchlist, services, admin, log out. */
export function ProfileMenu({
  user,
  onLogout,
}: {
  user: { name: string; email: string; avatarUrl: string | null; isAdmin: boolean };
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const items = [
    { href: '/profile', label: 'Profile & history', Icon: History },
    { href: '/watchlist', label: 'Watchlist', Icon: Bookmark },
    { href: '/onboarding', label: 'My services', Icon: Settings2 },
    ...(user.isAdmin ? [{ href: '/admin', label: 'Admin', Icon: ShieldCheck }] : []),
  ];

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Open profile menu"
        className="flex min-h-11 items-center gap-1.5 rounded-full p-1 pr-2 transition hover:bg-white/10"
      >
        <Avatar src={user.avatarUrl} name={user.name} size={36} />
        <ChevronDown className={`size-4 text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97, transition: { duration: 0.12 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="absolute top-full right-0 mt-2 w-64 origin-top-right overflow-hidden rounded-2xl border border-line bg-surface-2/95 p-1.5 shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-center gap-3 px-3 py-3">
              <Avatar src={user.avatarUrl} name={user.name} size={40} />
              <div className="min-w-0">
                <p className="truncate font-extrabold">{user.name}</p>
                <p className="truncate text-sm font-medium text-muted">{user.email}</p>
              </div>
            </div>
            <div className="my-1 h-px bg-line" />
            {items.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold transition-colors hover:bg-white/10"
              >
                <Icon className="size-4 text-muted" aria-hidden />
                {label}
              </Link>
            ))}
            <div className="my-1 h-px bg-line" />
            <button
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-bold text-primary-text transition-colors hover:bg-primary/10"
            >
              <LogOut className="size-4" aria-hidden />
              Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
