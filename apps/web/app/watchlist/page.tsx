import Link from 'next/link';
import { redirect } from 'next/navigation';
import { apiGetStatus, isDown } from '@/lib/api';
import { ProviderLogo } from '@/components/TitleCard';
import { Segmented } from '@/components/Segmented';
import { EmptyState } from '@/components/EmptyState';
import { ServerWaking } from '@/components/ServerWaking';
import { WatchlistItemActions } from '@/components/WatchlistItemActions';
import type { ProviderLite } from '@/lib/types';

interface Item {
  status: string;
  title: { id: number; name: string; posterUrl: string | null; year: number | null; providers: ProviderLite[] };
}
const TABS = [
  ['WANT', 'Want to watch'],
  ['WATCHING', 'Watching'],
  ['WATCHED', 'Watched'],
];

export default async function Watchlist({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const raw = (await searchParams).status;
  const status = TABS.some(([v]) => v === raw) ? raw! : 'WANT';
  const { data: items, status: code } = await apiGetStatus<Item[]>(`/watchlist?status=${status}`);
  if (code === 401) redirect('/login?next=/watchlist');
  if (isDown(code)) return <ServerWaking />;
  if (!items) {
    return (
      <div className="shell pt-24">
        <EmptyState figure="plug" label="A plug that stops short of its socket">
          Couldn&apos;t load your watchlist. Please try again in a moment.
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="shell pt-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">Your watchlist</h1>
        <Segmented id="wl" items={TABS.map(([v, l]) => ({ href: `/watchlist?status=${v}`, label: l, active: status === v }))} />
      </div>

      <div className="mt-8">
        {!items.length ? (
          <EmptyState figure="basket" label="An empty shopping basket">
            Nothing here yet.{' '}
            <Link href="/search" className="whitespace-nowrap text-primary-text">
              Find something to watch →
            </Link>
          </EmptyState>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {items.map(({ title: t, status }) => {
              const owned = t.providers.filter((p) => p.owned);
              const shown = owned.length ? owned : t.providers.slice(0, 4);
              return (
                <li
                  key={t.id}
                  className="flex items-center gap-4 rounded-[1.5rem] border border-line bg-surface p-3 transition hover:border-white/20"
                >
                  <Link href={`/title/${t.id}`} className="w-16 shrink-0 overflow-hidden rounded-xl">
                    {t.posterUrl ? (
                      <img src={t.posterUrl} alt="" className="aspect-[2/3] w-full object-cover" />
                    ) : (
                      <div className="aspect-[2/3] bg-surface-2" />
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/title/${t.id}`} className="block truncate text-lg font-extrabold tracking-tight hover:text-primary-text">
                      {t.name}
                    </Link>
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs font-bold">
                      {shown.map((p) => (
                        <ProviderLogo key={p.id} p={p} size={20} />
                      ))}
                      <span className={owned.length ? 'text-ok' : 'text-muted'}>
                        {owned.length ? 'On your services' : t.providers.length ? 'Not on your services' : 'Not streaming right now'}
                      </span>
                    </div>
                  </div>
                  <WatchlistItemActions titleId={t.id} status={status} name={t.name} />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
