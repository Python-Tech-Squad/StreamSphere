/**
 * Official websites of streaming services, used to show each service's real app icon when the catalog
 * source has no logo (TVMaze provides none). Keys are lower-case service names as stored in the catalog.
 */
const DOMAINS: Record<string, string> = {
  netflix: 'netflix.com',
  'prime video': 'primevideo.com',
  'amazon prime video': 'primevideo.com',
  'amazon prime video with ads': 'primevideo.com',
  jiohotstar: 'hotstar.com',
  hotstar: 'hotstar.com',
  'disney+ hotstar': 'hotstar.com',
  'disney+': 'disneyplus.com',
  sonyliv: 'sonyliv.com',
  'sony liv': 'sonyliv.com',
  zee5: 'zee5.com',
  jiocinema: 'hotstar.com', // merged into JioHotstar in 2025
  'apple tv': 'tv.apple.com',
  'apple tv+': 'tv.apple.com',
  'apple tv plus': 'tv.apple.com',
  crunchyroll: 'crunchyroll.com',
  'hbo max': 'max.com',
  max: 'max.com',
  hulu: 'hulu.com',
  'paramount+': 'paramountplus.com',
  'paramount plus': 'paramountplus.com',
  peacock: 'peacocktv.com',
  youtube: 'youtube.com',
  'youtube premium': 'youtube.com',
  vimeo: 'vimeo.com',
  'mx player': 'mxplayer.in',
  'acorn tv': 'acorn.tv',
  gagaoolala: 'gagaoolala.com',
  'lionsgate+': 'lionsgateplay.com',
  'lionsgate play': 'lionsgateplay.com',
  'nick app': 'nick.com',
  now: 'nowtv.com',
  aha: 'aha.video',
  'sun nxt': 'sunnxt.com',
  hoichoi: 'hoichoi.tv',
  'discovery+': 'discoveryplus.com',
  mubi: 'mubi.com',
  viki: 'viki.com',
  'rakuten viki': 'viki.com',
  britbox: 'britbox.com',
  shudder: 'shudder.com',
  'eros now': 'erosnow.com',
  shemaroome: 'shemaroome.com',
  'apple tv store': 'tv.apple.com',
  'google play movies': 'play.google.com',
  'amazon video': 'primevideo.com',
  'bbc iplayer': 'bbc.co.uk',
  'pickbox now': 'pickbox.tv',
  ruutu: 'ruutu.fi',
  'tencent qq': 'v.qq.com',
  'tencent video': 'v.qq.com',
  'tv 2 play': 'play.tv2.no',
};

/** Real logo for a service: its catalog logo if present, else its official app icon, else null. */
export function providerLogoUrl(p: { name: string; logoUrl: string | null }): string | null {
  if (p.logoUrl) return p.logoUrl;
  const domain = DOMAINS[p.name.trim().toLowerCase()];
  return domain
    ? `https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${domain}&size=128`
    : null;
}
