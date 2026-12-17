import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TitleType } from '@prisma/client';
import { PrismaService } from '../common/prisma.module';

export interface SearchParams {
  q?: string;
  providers?: number[];
  lang?: string;
  genre?: number;
  type?: TitleType;
  mine?: boolean;
  sort?: 'popular' | 'rating' | 'newest';
  page: number;
  limit: number;
}

const cardInclude = {
  availability: {
    select: { offerType: true, provider: { select: { id: true, name: true, logoUrl: true, priority: true } } },
  },
} satisfies Prisma.TitleInclude;

type CardRow = Prisma.TitleGetPayload<{ include: typeof cardInclude }>;

export function toCard(t: CardRow) {
  const seen = new Map<number, { id: number; name: string; logoUrl: string | null; offerType: string }>();
  for (const a of t.availability.sort((x, y) => x.provider.priority - y.provider.priority)) {
    if (!seen.has(a.provider.id))
      seen.set(a.provider.id, { id: a.provider.id, name: a.provider.name, logoUrl: a.provider.logoUrl, offerType: a.offerType });
  }
  return {
    id: t.id,
    name: t.name,
    type: t.type,
    language: t.language,
    year: t.releaseDate?.getUTCFullYear() ?? null,
    backdropUrl: t.backdropUrl,
    overview: t.overview,
    rating: t.rating,
    posterUrl: t.posterUrl,
    providers: [...seen.values()],
  };
}

@Injectable()
export class CatalogService {
  constructor(private prisma: PrismaService) {}

  providers() {
    return this.prisma.provider.findMany({ orderBy: [{ priority: 'asc' }, { name: 'asc' }] });
  }

  genres() {
    return this.prisma.genre.findMany({ orderBy: { name: 'asc' } });
  }

  private async userProviderIds(userId?: string) {
    if (!userId) return [];
    const subs = await this.prisma.userSubscription.findMany({ where: { userId }, select: { providerId: true } });
    return subs.map((s) => s.providerId);
  }

  async search(p: SearchParams, userId?: string) {
    const providerIds = p.mine ? await this.userProviderIds(userId) : (p.providers ?? []);
    const where: Prisma.TitleWhereInput = {
      ...(p.q && { name: { contains: p.q, mode: 'insensitive' } }),
      ...(p.lang && { language: p.lang }),
      ...(p.type && { type: p.type }),
      ...(p.genre && { genres: { some: { genreId: p.genre } } }),
      ...((p.mine || providerIds.length) && { availability: { some: { providerId: { in: providerIds } } } }),
    };
    // `id` breaks ties so pages never repeat or skip titles with equal scores.
    const orderBy: Prisma.TitleOrderByWithRelationInput[] = [
      p.sort === 'rating'
        ? { rating: { sort: 'desc', nulls: 'last' } }
        : p.sort === 'newest'
          ? { releaseDate: { sort: 'desc', nulls: 'last' } }
          : { popularity: 'desc' },
      { id: 'asc' },
    ];
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.title.findMany({ where, orderBy, skip: (p.page - 1) * p.limit, take: p.limit, include: cardInclude }),
      this.prisma.title.count({ where }),
    ]);
    return { data: rows.map(toCard), meta: { page: p.page, limit: p.limit, total } };
  }

  async title(id: number, userId?: string) {
    const t = await this.prisma.title.findUnique({
      where: { id },
      include: {
        genres: { select: { genre: true } },
        credits: { orderBy: { order: 'asc' }, take: 15, select: { role: true, character: true, person: true } },
        availability: { include: { provider: true }, orderBy: { provider: { priority: 'asc' } } },
      },
    });
    if (!t) throw new NotFoundException('Title not found');
    const [mine, inWatchlist, similar] = await Promise.all([
      this.userProviderIds(userId),
      userId ? this.prisma.watchlistItem.findUnique({ where: { userId_titleId: { userId, titleId: id } } }) : null,
      this.prisma.title.findMany({
        where: { id: { not: id }, type: t.type, genres: { some: { genreId: { in: t.genres.map((g) => g.genre.id) } } } },
        orderBy: [{ popularity: 'desc' }, { id: 'asc' }],
        take: 12,
        include: cardInclude,
      }),
    ]);
    return {
      ...t,
      genres: t.genres.map((g) => g.genre),
      cast: t.credits.map((c) => ({ ...c.person, role: c.role, character: c.character })),
      credits: undefined,
      availability: t.availability.map((a) => ({
        offerType: a.offerType,
        provider: a.provider,
        owned: mine.includes(a.providerId),
      })),
      inWatchlist: inWatchlist?.status ?? null,
      similar: similar.map(toCard),
    };
  }

  async home(userId?: string) {
    const mine = await this.userProviderIds(userId);
    const pref = userId ? await this.prisma.userPreference.findUnique({ where: { userId } }) : null;
    const langFilter: Prisma.TitleWhereInput = pref?.languages.length ? { language: { in: pref.languages } } : {};
    const recent = new Date(Date.now() - 1000 * 60 * 60 * 24 * 120);
    const row = (where: Prisma.TitleWhereInput, orderBy: Prisma.TitleOrderByWithRelationInput) =>
      this.prisma.title.findMany({ where, orderBy: [orderBy, { id: 'asc' }], take: 18, include: cardInclude }).then((r) => r.map(toCard));
    const [trending, newArrivals, onMyServices, topRated] = await Promise.all([
      row(langFilter, { popularity: 'desc' }),
      row({ ...langFilter, releaseDate: { gte: recent, lte: new Date() } }, { releaseDate: 'desc' }),
      mine.length
        ? row({ ...langFilter, availability: { some: { providerId: { in: mine } } } }, { popularity: 'desc' })
        : Promise.resolve([]),
      row({ ...langFilter, rating: { gte: 7.5 } }, { popularity: 'desc' }),
    ]);
    return { trending, newArrivals, onMyServices, topRated };
  }
}
