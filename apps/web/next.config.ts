import type { NextConfig } from 'next';
const config: NextConfig = {
  images: {
    // Backdrops/posters are resized and re-encoded (AVIF/WebP) for the viewer's screen instead of shipping multi-MB originals.
    formats: ['image/avif', 'image/webp'],
    qualities: [70, 75],
    // Some Indian ISPs (DNS64/NAT64) resolve image hosts to 64:ff9b:: addresses, which Next treats as private and
    // refuses to fetch. Allow that only in local development; production keeps the protection.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== 'production',
    remotePatterns: [
      { protocol: 'https', hostname: 'image.tmdb.org' },
      { protocol: 'https', hostname: 'static.tvmaze.com' },
      // OMDb posters (IMDb's image CDN)
      { protocol: 'https', hostname: 'm.media-amazon.com' },
      // Team photos on the footer card
      { protocol: 'https', hostname: 'github.com' },
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      // Official app icons of streaming services (lib/providerLogos.ts)
      { protocol: 'https', hostname: 't2.gstatic.com', pathname: '/faviconV2' },
    ],
    minimumCacheTTL: 60 * 60 * 24 * 7,
  },
  // Safe defaults for every page: no framing by other sites (clickjacking), no MIME sniffing, no full URLs leaked
  // to other sites, and https only on the live site.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ];
  },
};
export default config;
