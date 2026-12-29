import type { MetadataRoute } from 'next';
import { API } from '@/lib/api';
import { SITE } from '@/lib/site';
import type { Paged, TitleCard } from '@/lib/types';

export const dynamic = 'force-dynamic'; // titles are added every day

const PER_PAGE = 50;
const MAX_PAGES = 40;

async function titles(page: number): Promise<Paged<TitleCard>> {
  const res = await fetch(`${API}/search?limit=${PER_PAGE}&page=${page}`);
  if (!res.ok) throw new Error(`Sitemap: API answered ${res.status}`);
  return res.json();
}

/** Every page Google should know. Fails while the API is down, so Google retries instead of reading a list without titles. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const first = await titles(1);
  const pages = Math.min(Math.ceil(first.meta.total / PER_PAGE), MAX_PAGES);
  const rest = await Promise.all(Array.from({ length: Math.max(pages - 1, 0) }, (_, i) => titles(i + 2)));
  const ids = new Set([first, ...rest].flatMap((p) => p.data.map((t) => t.id)));
  return [
    ...['', '/search', '/faq', '/reviews', '/terms', '/privacy'].map((path) => ({ url: SITE + path })),
    ...[...ids].map((id) => ({ url: `${SITE}/title/${id}` })),
  ];
}
