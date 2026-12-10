import Link from 'next/link';
import { apiGet, getMe } from '@/lib/api';
import { Row } from '@/components/TitleCard';
import type { TitleCard } from '@/lib/types';

type Feed = Record<'trending' | 'newArrivals' | 'onMyServices' | 'topRated', TitleCard[]>;

export default async function Home() {
  const [feed, me] = await Promise.all([apiGet<Feed>('/feed/home'), getMe()]);
  if (!feed) return <p className="text-muted">Couldn&apos;t reach the API. Is it running on port 4000?</p>;
  const empty = !feed.trending.length;
  const hero = feed.onMyServices[0] ?? feed.trending[0];
  return (
    <>
      {me && !me.subscriptions.length && (
        <div className="mb-6 rounded-lg border border-primary/40 bg-primary/10 p-4 text-sm">
          Tell us which services you have to get a personalised feed.{' '}
          <Link href="/onboarding" className="underline">
            Set up →
          </Link>
        </div>
      )}
      {empty && (
        <p className="text-muted">
          The catalog is empty. Run <code>npm run sync</code> to import titles from TMDB.
        </p>
      )}
      {hero && (
        <Link href={`/title/${hero.id}`} className="mb-10 block overflow-hidden rounded-xl bg-surface p-6 sm:flex sm:gap-6">
          {hero.posterUrl && <img src={hero.posterUrl} alt="" className="hidden w-36 rounded-lg sm:block" />}
          <div>
            <p className="text-xs uppercase tracking-wider text-primary">Spotlight</p>
            <h1 className="mt-1 text-3xl font-bold">{hero.name}</h1>
            <p className="mt-1 text-muted">
              {hero.year} {hero.rating != null && `· ⭐ ${hero.rating.toFixed(1)}`}
            </p>
            {hero.providers[0] && (
              <p className="mt-4 text-sm">
                Available on <b>{hero.providers.map((p) => p.name).join(', ')}</b>
              </p>
            )}
          </div>
        </Link>
      )}
      <Row title="New on your services" items={feed.onMyServices} href="/search?mine=true" />
      <Row title="Trending now" items={feed.trending} href="/search" />
      <Row title="New arrivals" items={feed.newArrivals} href="/search?sort=newest" />
      <Row title="Top rated" items={feed.topRated} href="/search?sort=rating" />
    </>
  );
}
