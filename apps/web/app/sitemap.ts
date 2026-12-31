import type { MetadataRoute } from 'next';
import { API } from '@/lib/api';
import { SITE } from '@/lib/site';
import type { Paged, TitleCard } from '@/lib/types';

// Kept for an hour and then rebuilt in the background. If the API is down at that moment, the last good copy stays, so
// Google gets an answer even while the free API server sleeps.
export const revalidate = 3600;

const PER_PAGE = 50;
const MAX_PAGES = 40;
const TRIES = 9; // with the pauses about 40 s, enough for the API server to wake up
const PAUSE = 5000;

async function titles(page: number): Promise<Paged<TitleCard>> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${API}/search?limit=${PER_PAGE}&page=${page}`);
    if (res.ok) return res.json();
    if (res.status < 500 || attempt === TRIES) throw new Error(`Sitemap: API answered ${res.status}`);
    await new Promise((resolve) => setTimeout(resolve, PAUSE));
  }
}

async function titleIds(): Promise<Set<string | number>> {
  const first = await titles(1);
  const pages = Math.min(Math.ceil(first.meta.total / PER_PAGE), MAX_PAGES);
  const rest = await Promise.all(Array.from({ length: Math.max(pages - 1, 0) }, (_, i) => titles(i + 2)));
  return new Set([first, ...rest].flatMap((p) => p.data.map((t) => t.id)));
}

/** Every page Google should know. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const ids = await titleIds().catch((error) => {
    // A build without the API still has to pass; it lists the fixed pages until the first rebuild adds the titles.
    if (process.env.NEXT_PHASE === 'phase-production-build') return new Set<string | number>();
    throw error; // keeps the last good copy
  });
  return [
    ...['', '/search', '/tonight', '/faq', '/reviews', '/terms', '/privacy'].map((path) => ({ url: SITE + path })),
    ...[...ids].map((id) => ({ url: `${SITE}/title/${id}` })),
  ];
}
