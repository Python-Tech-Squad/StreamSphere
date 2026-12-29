import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    // Account pages are private. Search results are left out because each new query calls our data sources.
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/profile', '/watchlist', '/onboarding', '/search?'] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
