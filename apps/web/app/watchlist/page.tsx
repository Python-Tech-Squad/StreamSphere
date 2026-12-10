import Link from 'next/link';
import { redirect } from 'next/navigation';
import { apiGet } from '@/lib/api';
import { ProviderLogo } from '@/components/TitleCard';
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
  const status = (await searchParams).status ?? 'WANT';
  const items = await apiGet<Item[]>(`/watchlist?status=${status}`);
  if (!items) redirect('/login?next=/watchlist');
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Your watchlist</h1>
      <div className="mb-6 flex gap-2">
        {TABS.map(([v, l]) => (
          <Link key={v} href={`/watchlist?status=${v}`} className={`chip ${status === v ? 'chip-on' : ''}`}>
            {l}
          </Link>
        ))}
      </div>
      {!items.length && (
        <p className="text-muted">
          Nothing here yet.{' '}
          <Link href="/search" className="underline">
            Find something to watch →
          </Link>
        </p>
      )}
      <ul className="space-y-3">
        {items.map(({ title: t, status }) => {
          const owned = t.providers.filter((p) => p.owned);
          return (
            <li key={t.id} className="flex items-center gap-4 rounded-lg bg-surface p-3">
              <Link href={`/title/${t.id}`} className="w-14 shrink-0">
                {t.posterUrl ? <img src={t.posterUrl} alt="" className="rounded" /> : <div className="aspect-[2/3] rounded bg-surface-2" />}
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/title/${t.id}`} className="font-medium hover:text-primary">
                  {t.name}
                </Link>
                <span className="ml-2 text-sm text-muted">{t.year}</span>
                <div className="mt-1 flex items-center gap-1 text-xs text-muted">
                  {owned.length ? (
                    <>
                      {owned.map((p) => (
                        <ProviderLogo key={p.id} p={p} size={18} />
                      ))}{' '}
                      <span className="text-ok">on your services</span>
                    </>
                  ) : t.providers.length ? (
                    <>
                      {t.providers.slice(0, 4).map((p) => (
                        <ProviderLogo key={p.id} p={p} size={18} />
                      ))}{' '}
                      not on your services
                    </>
                  ) : (
                    'Not streaming right now'
                  )}
                </div>
              </div>
              <WatchlistItemActions titleId={t.id} status={status} />
            </li>
          );
        })}
      </ul>
    </>
  );
}
