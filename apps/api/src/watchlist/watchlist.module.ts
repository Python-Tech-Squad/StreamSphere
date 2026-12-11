import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Module,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsIn, IsInt, IsOptional } from 'class-validator';
import { WatchStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma.module';
import { CurrentUser, JwtGuard, JwtUser } from '../common/auth.guards';

const STATUSES = ['WANT', 'WATCHING', 'WATCHED'];
class AddDto {
  @IsInt() titleId: number;
  @IsOptional() @IsIn(STATUSES) status?: WatchStatus;
}
class StatusDto {
  @IsIn(STATUSES) status: WatchStatus;
}

@Controller('watchlist')
@UseGuards(JwtGuard)
export class WatchlistController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async list(@CurrentUser() u: JwtUser, @Query('status') status?: WatchStatus) {
    const [items, subs] = await Promise.all([
      this.prisma.watchlistItem.findMany({
        where: { userId: u.sub, ...(status && STATUSES.includes(status) && { status }) },
        orderBy: status === 'WATCHED' ? [{ watchedAt: { sort: 'desc', nulls: 'last' } }, { addedAt: 'desc' }] : { addedAt: 'desc' },
        include: { title: { include: { availability: { include: { provider: true } } } } },
      }),
      this.prisma.userSubscription.findMany({ where: { userId: u.sub }, select: { providerId: true } }),
    ]);
    const mine = new Set(subs.map((s) => s.providerId));
    return items.map(({ title, status, addedAt, updatedAt, watchedAt }) => ({
      status,
      addedAt,
      updatedAt,
      watchedAt,
      title: {
        id: title.id,
        name: title.name,
        type: title.type,
        posterUrl: title.posterUrl,
        year: title.releaseDate?.getUTCFullYear() ?? null,
        rating: title.rating,
        providers: title.availability.map((a) => ({
          id: a.provider.id,
          name: a.provider.name,
          logoUrl: a.provider.logoUrl,
          offerType: a.offerType,
          owned: mine.has(a.providerId),
        })),
      },
    }));
  }

  @Post()
  async add(@CurrentUser() u: JwtUser, @Body() dto: AddDto) {
    if (!(await this.prisma.title.findUnique({ where: { id: dto.titleId } }))) throw new NotFoundException('Title not found');
    return this.prisma.watchlistItem.upsert({
      where: { userId_titleId: { userId: u.sub, titleId: dto.titleId } },
      update: { status: dto.status ?? 'WANT', watchedAt: dto.status === 'WATCHED' ? new Date() : null },
      create: {
        userId: u.sub,
        titleId: dto.titleId,
        status: dto.status ?? 'WANT',
        watchedAt: dto.status === 'WATCHED' ? new Date() : null,
      },
    });
  }

  @Patch(':titleId')
  async update(@CurrentUser() u: JwtUser, @Param('titleId', ParseIntPipe) titleId: number, @Body() dto: StatusDto) {
    const r = await this.prisma.watchlistItem.updateMany({
      where: { userId: u.sub, titleId },
      data: { status: dto.status, watchedAt: dto.status === 'WATCHED' ? new Date() : null },
    });
    if (!r.count) throw new NotFoundException();
    return { titleId, status: dto.status };
  }

  @Delete(':titleId')
  @HttpCode(204)
  async remove(@CurrentUser() u: JwtUser, @Param('titleId', ParseIntPipe) titleId: number) {
    await this.prisma.watchlistItem.deleteMany({ where: { userId: u.sub, titleId } });
  }
}

@Module({ controllers: [WatchlistController] })
export class WatchlistModule {}
