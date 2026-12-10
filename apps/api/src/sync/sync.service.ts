import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { OfferType, TitleType } from '@prisma/client';
import { PrismaService } from '../common/prisma.module';
import { IMG, TmdbClient, pool } from './tmdb.client';
import { TvmazeSync } from './tvmaze';

const OFFER_MAP: Record<string, OfferType> = { flatrate: 'FLATRATE', free: 'FREE', ads: 'ADS', rent: 'RENT', buy: 'BUY' };
const INDIAN_LANGS = ['hi', 'ta', 'te', 'ml', 'kn', 'bn', 'mr'];

@Injectable()
export class SyncService {
  private log = new Logger('Sync');
  private running = false;

  constructor(private prisma: PrismaService) {}

  get isRunning() {
    return this.running;
  }

  @Cron('0 3 * * *')
  async nightly() {
    await this.run().catch(() => undefined);
  }

  /**
   * Runs each source in CATALOG_SOURCES (default "tmdb,tvmaze"), each recorded as its own SyncLog row.
   * TMDB is skipped with a warning when TMDB_API_KEY is not set; TVMaze needs no key.
   */
  async run(pages = Number(process.env.SYNC_PAGES ?? 5)) {
    if (this.running) throw new Error('Sync already running');
    this.running = true;
    try {
      const sources = (process.env.CATALOG_SOURCES ?? 'tmdb,tvmaze')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const results: Record<string, number> = {};
      let ran = 0;
      let failed = 0;
      for (const src of sources) {
        if (src === 'tmdb' && !process.env.TMDB_API_KEY) {
          this.log.warn('TMDB_API_KEY is not set; skipping TMDB');
          continue;
        }
        if (src !== 'tmdb' && src !== 'tvmaze') {
          this.log.warn(`Unknown catalog source "${src}" ignored`);
          continue;
        }
        ran++;
        try {
          results[src] = await this.logged(`catalog:${src}`, () =>
            src === 'tmdb' ? this.runTmdb(pages) : new TvmazeSync(this.prisma, this.log).run(),
          );
        } catch {
          failed++;
        }
      }
      if (!ran) throw new Error('No catalog source available (set TMDB_API_KEY or include tvmaze in CATALOG_SOURCES)');
      if (failed === ran) throw new Error('All catalog sources failed; see sync logs');
      return results;
    } finally {
      this.running = false;
    }
  }

  /** Wraps one source run in a SyncLog row (RUNNING → SUCCESS/FAILED). */
  private async logged(job: string, fn: () => Promise<number>) {
    const log = await this.prisma.syncLog.create({ data: { job, status: 'RUNNING' } });
    try {
      const items = await fn();
      await this.prisma.syncLog.update({ where: { id: log.id }, data: { status: 'SUCCESS', items, finishedAt: new Date() } });
      this.log.log(`${job} finished: ${items} titles`);
      return items;
    } catch (e) {
      await this.prisma.syncLog.update({
        where: { id: log.id },
        data: { status: 'FAILED', error: (e as Error).message, finishedAt: new Date() },
      });
      this.log.error(`${job}: ${(e as Error).message}`);
      throw e;
    }
  }

  private async runTmdb(pages: number) {
    {
      const tmdb = new TmdbClient(process.env.TMDB_API_KEY ?? '');
      const region = process.env.TMDB_REGION ?? 'IN';
      await this.syncGenres(tmdb);
      await this.syncProviders(tmdb, region);
      const discovered = await this.discover(tmdb, region, pages);
      this.log.log(`Discovered ${discovered.length} titles, fetching details…`);
      let done = 0;
      await pool(discovered, 6, async (t) => {
        try {
          await this.syncDetails(tmdb, t.tmdbId, t.type, region);
        } catch (e) {
          this.log.warn(`Details failed for ${t.type} ${t.tmdbId}: ${(e as Error).message}`);
        }
        if (++done % 50 === 0) this.log.log(`${done}/${discovered.length}`);
      });
      return done;
    }
  }

  private async syncGenres(tmdb: TmdbClient) {
    const [m, t] = await Promise.all([tmdb.get('/genre/movie/list'), tmdb.get('/genre/tv/list')]);
    for (const g of [...m.genres, ...t.genres]) {
      await this.prisma.genre.upsert({ where: { id: g.id }, update: { name: g.name }, create: { id: g.id, name: g.name } });
    }
  }

  private async syncProviders(tmdb: TmdbClient, region: string) {
    const [m, t] = await Promise.all([
      tmdb.get('/watch/providers/movie', { watch_region: region }),
      tmdb.get('/watch/providers/tv', { watch_region: region }),
    ]);
    const all = new Map<number, any>();
    for (const p of [...m.results, ...t.results]) all.set(p.provider_id, p);
    for (const p of all.values()) {
      const data = {
        name: p.provider_name,
        logoUrl: p.logo_path ? `${IMG}w92${p.logo_path}` : null,
        priority: p.display_priorities?.[region] ?? p.display_priority ?? 999,
      };
      // Adopt a provider TVMaze created earlier under the same name instead of duplicating it.
      if (!(await this.prisma.provider.findUnique({ where: { tmdbId: p.provider_id } }))) {
        const twin = await this.prisma.provider.findFirst({ where: { tmdbId: null, name: { equals: data.name, mode: 'insensitive' } } });
        if (twin) await this.prisma.provider.update({ where: { id: twin.id }, data: { tmdbId: p.provider_id } });
      }
      await this.prisma.provider.upsert({ where: { tmdbId: p.provider_id }, update: data, create: { tmdbId: p.provider_id, ...data } });
    }
  }

  /** Popular titles available in the region, plus popular titles per Indian language. */
  private async discover(tmdb: TmdbClient, region: string, pages: number) {
    const found = new Map<string, { tmdbId: number; type: TitleType }>();
    const jobs: { kind: 'movie' | 'tv'; page: number; lang?: string }[] = [];
    for (const kind of ['movie', 'tv'] as const) {
      for (let page = 1; page <= pages; page++) jobs.push({ kind, page });
      for (const lang of INDIAN_LANGS) for (let page = 1; page <= Math.ceil(pages / 2); page++) jobs.push({ kind, page, lang });
    }
    await pool(jobs, 6, async ({ kind, page, lang }) => {
      const res = await tmdb.get(`/discover/${kind}`, {
        watch_region: region,
        with_watch_monetization_types: 'flatrate|free|ads|rent|buy',
        sort_by: 'popularity.desc',
        page,
        ...(lang && { with_original_language: lang }),
      });
      const type: TitleType = kind === 'movie' ? 'MOVIE' : 'SERIES';
      for (const r of res.results) found.set(`${type}:${r.id}`, { tmdbId: r.id, type });
    });
    return [...found.values()];
  }

  private async syncDetails(tmdb: TmdbClient, tmdbId: number, type: TitleType, region: string) {
    const kind = type === 'MOVIE' ? 'movie' : 'tv';
    const d = await tmdb.get(`/${kind}/${tmdbId}`, { append_to_response: 'credits,videos,watch/providers' });
    const trailer = (d.videos?.results ?? []).find((v: any) => v.site === 'YouTube' && v.type === 'Trailer');
    const wp = d['watch/providers']?.results?.[region];
    const date = d.release_date || d.first_air_date;
    const data = {
      name: d.title ?? d.name,
      overview: d.overview || null,
      language: d.original_language,
      releaseDate: date ? new Date(date) : null,
      runtime: d.runtime ?? d.episode_run_time?.[0] ?? null,
      rating: d.vote_count > 20 ? d.vote_average : null,
      popularity: d.popularity ?? 0,
      posterUrl: d.poster_path ? `${IMG}w342${d.poster_path}` : null,
      backdropUrl: d.backdrop_path ? `${IMG}w1280${d.backdrop_path}` : null,
      trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
      watchLink: wp?.link ?? null,
      detailsSynced: true,
    };
    // Adopt a series TVMaze imported earlier (same name and premiere year) instead of duplicating it.
    if (type === 'SERIES' && !(await this.prisma.title.findUnique({ where: { tmdbId_type: { tmdbId, type } } }))) {
      const y = data.releaseDate?.getUTCFullYear();
      const twin = await this.prisma.title.findFirst({
        where: {
          tmdbId: null,
          type,
          name: { equals: data.name, mode: 'insensitive' },
          ...(y && { releaseDate: { gte: new Date(Date.UTC(y, 0, 1)), lt: new Date(Date.UTC(y + 1, 0, 1)) } }),
        },
      });
      if (twin) await this.prisma.title.update({ where: { id: twin.id }, data: { tmdbId } });
    }
    const title = await this.prisma.title.upsert({
      where: { tmdbId_type: { tmdbId, type } },
      update: data,
      create: { tmdbId, type, ...data },
    });

    // Genres
    await this.prisma.titleGenre.deleteMany({ where: { titleId: title.id } });
    await this.prisma.titleGenre.createMany({
      data: (d.genres ?? []).map((g: any) => ({ titleId: title.id, genreId: g.id })),
      skipDuplicates: true,
    });

    // Credits: top cast + directors/creators
    const people = [
      ...(d.credits?.cast ?? []).slice(0, 12).map((c: any) => ({ p: c, role: 'CAST', character: c.character, order: c.order })),
      ...(d.credits?.crew ?? [])
        .filter((c: any) => c.job === 'Director')
        .map((c: any) => ({ p: c, role: 'DIRECTOR', character: null, order: 100 })),
      ...(d.created_by ?? []).map((c: any) => ({ p: c, role: 'CREATOR', character: null, order: 100 })),
    ];
    await this.prisma.credit.deleteMany({ where: { titleId: title.id } });
    for (const c of people) {
      const person = await this.prisma.person.upsert({
        where: { tmdbId: c.p.id },
        update: { name: c.p.name, profileUrl: c.p.profile_path ? `${IMG}w185${c.p.profile_path}` : null },
        create: { tmdbId: c.p.id, name: c.p.name, profileUrl: c.p.profile_path ? `${IMG}w185${c.p.profile_path}` : null },
      });
      await this.prisma.credit.upsert({
        where: { titleId_personId_role: { titleId: title.id, personId: person.id, role: c.role } },
        update: {},
        create: { titleId: title.id, personId: person.id, role: c.role, character: c.character, order: c.order },
      });
    }

    // Availability (diff: keep firstSeen for existing offers, drop offers no longer listed)
    const now = new Date();
    const keep: number[] = [];
    for (const [key, offer] of Object.entries(OFFER_MAP)) {
      for (const p of wp?.[key] ?? []) {
        const provider = await this.prisma.provider.findUnique({ where: { tmdbId: p.provider_id } });
        if (!provider) continue;
        const a = await this.prisma.availability.upsert({
          where: { titleId_providerId_region_offerType: { titleId: title.id, providerId: provider.id, region, offerType: offer } },
          update: { lastSeen: now },
          create: { titleId: title.id, providerId: provider.id, region, offerType: offer, lastSeen: now },
        });
        keep.push(a.id);
      }
    }
    await this.prisma.availability.deleteMany({ where: { titleId: title.id, region, id: { notIn: keep } } });
  }
}
