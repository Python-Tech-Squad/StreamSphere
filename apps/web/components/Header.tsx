import Link from 'next/link';
import { getMe } from '@/lib/api';
import { LogoutButton } from './LogoutButton';

export async function Header() {
  const me = await getMe();
  return (
    <header className="sticky top-0 z-20 border-b border-white/5 bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
        <Link href="/" className="text-lg font-bold tracking-tight">
          Stream<span className="text-primary">Sphere</span>
        </Link>
        <form action="/search" className="flex-1">
          <input name="q" placeholder="Search movies & shows…" aria-label="Search" className="input max-w-md" />
        </form>
        <nav className="flex items-center gap-3 text-sm">
          {me ? (
            <>
              <Link href="/watchlist" className="hover:text-primary">
                Watchlist
              </Link>
              <Link href="/onboarding" className="hidden hover:text-primary sm:inline">
                My services
              </Link>
              {me.role === 'ADMIN' && (
                <Link href="/admin" className="hover:text-primary">
                  Admin
                </Link>
              )}
              <LogoutButton />
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-primary">
                Log in
              </Link>
              <Link href="/register" className="btn-primary py-1.5">
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
