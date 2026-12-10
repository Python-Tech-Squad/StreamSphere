'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { motion, useMotionValueEvent, useScroll } from 'motion/react';
import { Bookmark, Search, Settings2, ShieldCheck, LogOut } from 'lucide-react';
import { setToken } from '@/lib/client';

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/search', label: 'Browse' },
  { href: '/watchlist', label: 'Watchlist', auth: true },
];

export function HeaderBar({ user }: { user: { name: string; isAdmin: boolean } | null }) {
  const path = usePathname();
  const router = useRouter();
  const { scrollY } = useScroll();
  const [solid, setSolid] = useState(false);
  const [focus, setFocus] = useState(false);
  useMotionValueEvent(scrollY, 'change', (y) => setSolid(y > 24));

  const logout = () => {
    setToken(null);
    router.push('/');
    router.refresh();
  };

  return (
    <motion.header
      className="fixed inset-x-0 top-0 z-40"
      animate={{
        backgroundColor: solid ? 'rgba(10,10,12,0.72)' : 'rgba(0,0,0,0)',
        borderColor: solid ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0)',
      }}
      transition={{ duration: 0.35, ease: [0.25, 0.1, 0.25, 1] }}
      style={{ borderBottomWidth: 1, backdropFilter: solid ? 'saturate(180%) blur(20px)' : 'none' }}
    >
      <div className="shell flex h-16 items-center gap-3 sm:gap-6">
        <Link href="/" className="shrink-0 text-xl font-extrabold tracking-tight">
          Stream<span className="text-primary">Sphere</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.filter((n) => !n.auth || user).map((n) => {
            const active = n.href === '/' ? path === '/' : path.startsWith(n.href);
            return (
              <Link key={n.href} href={n.href} className="relative rounded-full px-4 py-2 text-sm font-bold">
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-full bg-white/10"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
                <span className={`relative ${active ? 'text-white' : 'text-muted hover:text-white'}`}>{n.label}</span>
              </Link>
            );
          })}
        </nav>

        <Link
          href="/search"
          aria-label="Search"
          className="ml-auto grid size-10 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-white sm:hidden"
        >
          <Search className="size-[18px]" />
        </Link>
        <form action="/search" className="ml-auto hidden sm:block" role="search">
          <motion.label
            animate={{ width: focus ? 340 : 240 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="glass flex max-w-full items-center gap-2 rounded-full px-4 py-2"
          >
            <Search className="size-4 shrink-0 text-muted" aria-hidden />
            <input
              name="q"
              placeholder="Movies, shows, actors"
              aria-label="Search"
              onFocus={() => setFocus(true)}
              onBlur={() => setFocus(false)}
              className="w-full bg-transparent text-sm font-semibold outline-none placeholder:text-muted"
            />
          </motion.label>
        </form>

        {user ? (
          <div className="flex items-center gap-1">
            <IconLink href="/watchlist" label="Watchlist" className="md:hidden">
              <Bookmark className="size-[18px]" />
            </IconLink>
            <IconLink href="/onboarding" label="My services">
              <Settings2 className="size-[18px]" />
            </IconLink>
            {user.isAdmin && (
              <IconLink href="/admin" label="Admin">
                <ShieldCheck className="size-[18px]" />
              </IconLink>
            )}
            <button
              onClick={logout}
              aria-label="Log out"
              title="Log out"
              className="grid size-10 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-white"
            >
              <LogOut className="size-[18px]" />
            </button>
          </div>
        ) : (
          <div className="flex shrink-0 items-center gap-2">
            <Link href="/login" className="hidden text-sm font-bold text-muted transition hover:text-white sm:block">
              Sign in
            </Link>
            <Link href="/register" className="btn-light px-4 py-2 text-sm">
              Get started
            </Link>
          </div>
        )}
      </div>
    </motion.header>
  );
}

function IconLink({
  href,
  label,
  className = '',
  children,
}: {
  href: string;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className={`grid size-10 place-items-center rounded-full text-muted transition hover:bg-white/10 hover:text-white ${className}`}
    >
      {children}
    </Link>
  );
}
