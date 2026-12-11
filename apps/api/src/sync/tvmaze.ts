import { Logger } from '@nestjs/common';
import { PrismaService } from '../common/prisma.module';
import { pool } from './tmdb.client';

const BASE = 'https://api.tvmaze.com';

/** Minimal TVMaze client (no key). Rate limit is ~20 calls / 10 s, so 429s are retried with backoff. Returns null on 404. */
export class TvmazeClient {
  async get<T = any>(path: string, attempt = 0): Promise<T | null> {
    const res = await fetch(`${BASE}${path}`, { headers: { accept: 'application/json' } });
    if (res.status === 404) return null;
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      await new Promise((r) => setTimeout(r, 1500 * 2 ** attempt));
      return this.get(path, attempt + 1);
    }
    if (!res.ok) throw new Error(`TVMaze ${res.status} ${path}`);
    return res.json() as Promise<T>;
  }
}

// ---------- pure mapping helpers (unit-tested) ----------

const LANG: Record<string, string> = {
  English: 'en',
  Hindi: 'hi',
  Tamil: 'ta',
  Telugu: 'te',
  Malayalam: 'ml',
  Kannada: 'kn',
  Bengali: 'bn',
  Marathi: 'mr',
  Korean: 'ko',
  Japanese: 'ja',
  Spanish: 'es',
  French: 'fr',
  German: 'de',
  Turkish: 'tr',
  Punjabi: 'pa',
  Gujarati: 'gu',
};
const INDIAN = new Set(['hi', 'ta', 'te', 'ml', 'kn', 'bn', 'mr', 'pa', 'gu']);

/** TVMaze genre name → TMDB TV/movie genre id and canonical TMDB name, so both sources share one genre list. */
export const GENRE_MAP: Record<string, [number, string]> = {
  Action: [10759, 'Action & Adventure'],
  Adventure: [10759, 'Action & Adventure'],
  Anime: [16, 'Animation'],
  Children: [10762, 'Kids'],
  Comedy: [35, 'Comedy'],
  Crime: [80, 'Crime'],
  Drama: [18, 'Drama'],
  Family: [10751, 'Family'],
  Fantasy: [10765, 'Sci-Fi & Fantasy'],
  'Science-Fiction': [10765, 'Sci-Fi & Fantasy'],
  Supernatural: [10765, 'Sci-Fi & Fantasy'],
  History: [36, 'History'],
  Horror: [27, 'Horror'],
  Music: [10402, 'Music'],
  Mystery: [9648, 'Mystery'],
  Romance: [10749, 'Romance'],
  Thriller: [53, 'Thriller'],
  War: [10768, 'War & Politics'],
  Western: [37, 'Western'],
};

/** TVMaze web-channel names that differ from TMDB provider names. */
const PROVIDER_ALIASES: Record<string, string[]> = {
  'Prime Video': ['Amazon Prime Video'],
  'Disney+ Hotstar': ['JioHotstar', 'Hotstar'],
  Hotstar: ['JioHotstar', 'Disney+ Hotstar'],
  JioHotstar: ['Disney+ Hotstar', 'Hotstar'],
  ZEE5: ['Zee5'],
  SonyLIV: ['Sony Liv'],
};

export const langCode = (name?: string | null) => (name ? (LANG[name] ?? name.slice(0, 2).toLowerCase()) : 'xx');

export function stripHtml(html?: string | null): string | null {
  if (!html) return null;
  const text = html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text || null;
}

/** A show is in scope when it streams on a web channel that is global or Indian, and has a poster. */
export function isIndiaOtt(s: any): boolean {
  const c = s.webChannel?.country?.code;
  return !!s.webChannel && (!c || c === 'IN') && !!s.image && s.status !== 'In Development';
}

/** Ranking score: TVMaze `weight` (0–100) with a boost for Indian-language shows. */
export const score = (s: any) => (s.weight ?? 0) + (INDIAN.has(langCode(s.language)) ? 25 : 0);

export function showToTitle(s: any) {
  const bg =
    (s._embedded?.images ?? []).find((i: any) => i.type === 'background' && i.main) ??
    (s._embedded?.images ?? []).find((i: any) => i.type === 'background');
  const site: string | null = s.officialSite ?? null;
  return {
    name: s.name as string,
    overview: stripHtml(s.summary),
    language: langCode(s.language),
    releaseDate: s.premiered ? new Date(s.premiered) : null,
    runtime: s.averageRuntime ?? s.runtime ?? null,
    rating: s.rating?.average ?? null,
    popularity: s.weight ?? 0,
    posterUrl: s.image?.medium ?? s.image?.original ?? null,
    backdropUrl: bg?.resolutions?.original?.url ?? null,
    watchLink: site && /^https?:\/\//.test(site) ? site : null,
    detailsSynced: true,
  };
}

// ---------- sync ----------

export class TvmazeSync {
  private client = new TvmazeClient();
  private providers = new Map<number, number>(); // tvmaze webChannel id → Provider.id

  constructor(
    private prisma: PrismaService,
    private log: Logger,
  ) {}

  /** Imports up to `limit` India-relevant streaming series. Returns the number of shows processed. */
  async run(limit = Number(process.env.TVMAZE_LIMIT ?? 300), region = process.env.TMDB_REGION ?? 'IN') {
    const index: any[] = [];
    for (let page = 0; ; page++) {
      const batch = await this.client.get<any[]>(`/shows?page=${page}`);
      if (!batch?.length) break;
      index.push(...batch.filter(isIndiaOtt));
    }
    const picked = index.sort((a, b) => score(b) - score(a)).slice(0, limit);
    this.log.log(`TVMaze: ${index.length} streaming shows in scope, importing top ${picked.length}…`);
    let done = 0;
    await pool(picked, 2, async (s) => {
      try {
        await this.syncShow(s.id, region);
      } catch (e) {
        this.log.warn(`TVMaze show ${s.id} failed: ${(e as Error).message}`);
      }
      if (++done % 50 === 0) this.log.log(`TVMaze ${done}/${picked.length}`);
    });
    return done;
  }

  /** Imports the best TVMaze matches for a search query. Returns how many shows were imported. */
  async importForQuery(q: string, region = process.env.TMDB_REGION ?? 'IN', max = 6) {
    const hits = (await this.client.get<any[]>(`/search/shows?q=${encodeURIComponent(q)}`)) ?? [];
    const shows = hits
      .map((h) => h.show)
      .filter((s) => s?.image && s.status !== 'In Development')
      .slice(0, max);
    await pool(shows, 2, async (s) => {
      await this.syncShow(s.id, region).catch((e) => this.log.warn(`TVMaze show ${s.id} failed: ${(e as Error).message}`));
    });
    return shows.length;
  }

  async syncShow(tvmazeId: number, region: string) {
    const s = await this.client.get(`/shows/${tvmazeId}?embed[]=cast&embed[]=images`);
    if (!s) return;
    const data = showToTitle(s);

    // Link to an existing TMDB copy of the same series instead of duplicating it; TMDB data stays authoritative.
    const existing = await this.prisma.title.findUnique({ where: { tvmazeId } });
    if (existing?.tmdbId) return;
    if (!existing) {
      const y = data.releaseDate?.getUTCFullYear();
      const twin = await this.prisma.title.findFirst({
        where: {
          tvmazeId: null,
          type: 'SERIES',
          name: { equals: data.name, mode: 'insensitive' },
          // Without a premiere year, only adopt a twin that also has none (avoids merging a remake into the original).
          releaseDate: y ? { gte: new Date(Date.UTC(y, 0, 1)), lt: new Date(Date.UTC(y + 1, 0, 1)) } : null,
        },
      });
      if (twin) {
        await this.prisma.title.update({ where: { id: twin.id }, data: { tvmazeId } });
        return;
      }
    }

    const title = await this.prisma.title.upsert({
      where: { tvmazeId },
      update: data,
      create: { tvmazeId, type: 'SERIES', ...data },
    });

    // Genres
    const genres = new Map<number, string>();
    for (const g of s.genres ?? []) if (GENRE_MAP[g]) genres.set(...GENRE_MAP[g]);
    for (const [id, name] of genres) await this.prisma.genre.upsert({ where: { id }, update: {}, create: { id, name } });
    await this.prisma.titleGenre.deleteMany({ where: { titleId: title.id } });
    await this.prisma.titleGenre.createMany({
      data: [...genres.keys()].map((genreId) => ({ titleId: title.id, genreId })),
      skipDuplicates: true,
    });

    // Cast (top 12)
    await this.prisma.credit.deleteMany({ where: { titleId: title.id } });
    for (const [order, c] of (s._embedded?.cast ?? []).slice(0, 12).entries()) {
      const p = c.person;
      const profileUrl = p.image?.medium ?? null;
      const person = await this.prisma.person.upsert({
        where: { tvmazeId: p.id },
        update: { name: p.name, profileUrl },
        create: { tvmazeId: p.id, name: p.name, profileUrl },
      });
      await this.prisma.credit.upsert({
        where: { titleId_personId_role: { titleId: title.id, personId: person.id, role: 'CAST' } },
        update: {},
        create: { titleId: title.id, personId: person.id, role: 'CAST', character: c.character?.name ?? null, order },
      });
    }

    // Availability: the show's streaming service (subscription). Broadcast-only shows have none.
    if (!s.webChannel) return;
    const providerId = await this.ensureProvider(s.webChannel);
    const now = new Date();
    const a = await this.prisma.availability.upsert({
      where: { titleId_providerId_region_offerType: { titleId: title.id, providerId, region, offerType: 'FLATRATE' } },
      update: { lastSeen: now },
      create: { titleId: title.id, providerId, region, offerType: 'FLATRATE', lastSeen: now },
    });
    await this.prisma.availability.deleteMany({ where: { titleId: title.id, region, id: { not: a.id } } });
  }

  /** Finds the Provider for a TVMaze web channel by id, then by (aliased) name, else creates it. */
  private async ensureProvider(wc: { id: number; name: string }): Promise<number> {
    const cached = this.providers.get(wc.id);
    if (cached) return cached;
    let p = await this.prisma.provider.findUnique({ where: { tvmazeId: wc.id } });
    if (!p) {
      const names = [wc.name, ...(PROVIDER_ALIASES[wc.name] ?? [])];
      const match = await this.prisma.provider.findFirst({
        where: { tvmazeId: null, OR: names.map((n) => ({ name: { equals: n, mode: 'insensitive' as const } })) },
      });
      try {
        p = match
          ? await this.prisma.provider.update({ where: { id: match.id }, data: { tvmazeId: wc.id } })
          : await this.prisma.provider.create({ data: { tvmazeId: wc.id, name: wc.name, priority: 500 } });
      } catch (e) {
        // A concurrent import created or linked it first (unique tvmazeId): use that row.
        if ((e as { code?: string }).code !== 'P2002') throw e;
        p = await this.prisma.provider.findUniqueOrThrow({ where: { tvmazeId: wc.id } });
      }
    }
    this.providers.set(wc.id, p.id);
    return p.id;
  }
}
