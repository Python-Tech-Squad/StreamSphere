import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { apiGet, getMe } from '@/lib/api';
import { RankedRow, Row } from '@/components/TitleCard';
import { Hero } from '@/components/Hero';
import { FeatureBento, LanguageTiles, ProviderMarquee } from '@/components/HomeExtras';
import { EmptyState } from '@/components/EmptyState';
import { ServerWaking } from '@/components/ServerWaking';
import { SITE } from '@/lib/site';
import type { ProviderLite, TitleCard } from '@/lib/types';

type Feed = Record<'trending' | 'newArrivals' | 'onMyServices' | 'topRated', TitleCard[]>;

/** Tells Google the name to show for the site in its results. */
const SITE_NAME = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'StreamSphere', url: `${SITE}/` };

/** Three posters fanned out like cards in a hand. */
const FAN = ['left-0 -rotate-6', 'left-1/2 z-10 -translate-x-1/2', 'right-0 rotate-6'];

export default async function Home() {
  const [feed, me, providers] = await Promise.all([apiGet<Feed>('/feed/home'), getMe(), apiGet<ProviderLite[]>('/providers')]);
  if (!feed) return <ServerWaking />;
  if (!feed.trending.length)
    return (
      <div className="shell pt-28">
        <EmptyState figure="drawer" label="An empty filing drawer">
          The catalog is empty. Run <code className="rounded bg-surface-3 px-1.5 py-0.5">npm run sync</code> to import titles from TMDB.
        </EmptyState>
      </div>
    );

  const featured = feed.onMyServices.length >= 3 ? feed.onMyServices : feed.trending;
  return (
    <>
      <script type="application/ld+json">{JSON.stringify(SITE_NAME)}</script>
      <Hero items={featured} />
      <div className="relative z-10 -mt-6">
        {me && !me.subscriptions.length && (
          <div className="shell mb-10">
            <Link
              href="/onboarding"
              className="group flex items-center gap-4 rounded-[1.5rem] border border-primary/30 bg-gradient-to-r from-primary/20 to-transparent p-5 transition hover:border-primary/60"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-on-primary">
                <Sparkles className="size-5" />
              </span>
              <span className="flex-1">
                <span className="block text-lg font-extrabold tracking-tight">Make it yours</span>
                <span className="block font-medium text-muted">
                  Pick the services you pay for and we&apos;ll build your feed around them.
                </span>
              </span>
              <span className="btn-primary hidden sm:inline-flex">Set up</span>
            </Link>
          </div>
        )}
        <div className="shell mb-12">
          <Link
            href="/tonight"
            className="group flex items-center gap-5 rounded-[1.75rem] border border-line bg-surface-2 p-5 transition-colors hover:border-white/25 sm:p-7"
          >
            <span aria-hidden className="relative h-24 w-28 shrink-0 sm:h-28 sm:w-36">
              {feed.trending
                .filter((t) => t.posterUrl)
                .slice(0, 3)
                .map((t, i) => (
                  <img
                    key={t.id}
                    src={t.posterUrl!}
                    alt=""
                    className={`absolute top-0 h-full rounded-xl object-cover ring-2 ring-surface-2 ${FAN[i]}`}
                  />
                ))}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xl font-extrabold tracking-tight sm:text-2xl">Not sure what to watch?</span>
              <span className="mt-1 block font-medium text-muted">Pick a mood and swipe until something fits tonight.</span>
            </span>
            <ArrowRight className="size-6 shrink-0 text-primary-text transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        </div>
        <Row eyebrow="For you" title="New on your services" items={feed.onMyServices} href="/search?mine=true" />
        <RankedRow title="Top 10 in India today" items={feed.trending} />
        {!me && <FeatureBento />}
        <Row title="Fresh arrivals" items={feed.newArrivals} href="/search?sort=newest" />
        <ProviderMarquee providers={providers ?? []} />
        <Row eyebrow="Critics & audiences" title="Highest rated" items={feed.topRated} href="/search?sort=rating" />
        <LanguageTiles />
        <Row title="Trending now" items={feed.trending.slice(10)} href="/search" />
      </div>
    </>
  );
}
