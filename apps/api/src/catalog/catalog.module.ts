import { Controller, Get, Module, NotFoundException, Param, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { TitleType } from '@prisma/client';
import { CatalogService } from './catalog.service';
import { CurrentUser, JwtUser, OptionalJwtGuard } from '../common/auth.guards';
import { SyncModule } from '../sync/sync.module';
import { SyncService } from '../sync/sync.service';

/** How long a search waits for the live import before answering with what is already in the catalog. */
const LIVE_IMPORT_WAIT_MS = 4500;

class SearchQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @Transform(({ value }) => String(value).split(',').map(Number).filter(Boolean)) @IsInt({ each: true }) providers?: number[];
  @IsOptional() @IsString() @MaxLength(5) lang?: string;
  @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() genre?: number;
  @IsOptional() @IsIn(['MOVIE', 'SERIES']) type?: TitleType;
  @IsOptional() @Transform(({ value }) => value === 'true' || value === '1') @IsBoolean() mine?: boolean;
  @IsOptional() @IsIn(['popular', 'rating', 'newest']) sort?: 'popular' | 'rating' | 'newest';
  @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() @Min(1) page = 1;
  @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() @Min(1) @Max(50) limit = 20;
}

@Controller()
@UseGuards(OptionalJwtGuard)
export class CatalogController {
  constructor(
    private catalog: CatalogService,
    private sync: SyncService,
  ) {}

  @Get('providers') providers() {
    return this.catalog.providers();
  }
  @Get('genres') genres() {
    return this.catalog.genres();
  }

  @Get('search')
  async search(@Query() q: SearchQuery, @CurrentUser() u?: JwtUser) {
    const local = await this.catalog.search(q, u?.sub);
    if (!q.q || q.page !== 1 || q.mine) return local;
    // Also pull matches from the upstream sources, so any movie or show can be found. If the catalog already has
    // a full page of matches, answer at once and import in the background; otherwise wait briefly for new titles.
    const live = this.sync.importForQuery(q.q).catch(() => undefined);
    if (local.meta.total >= q.limit) return local;
    await Promise.race([live, new Promise((r) => setTimeout(r, LIVE_IMPORT_WAIT_MS))]);
    return this.catalog.search(q, u?.sub);
  }

  @Get('titles/:id')
  title(@Param('id', ParseIntPipe) id: number, @CurrentUser() u?: JwtUser) {
    if (id < 1 || id > 2_147_483_647) throw new NotFoundException();
    return this.catalog.title(id, u?.sub);
  }

  @Get('feed/home')
  home(@CurrentUser() u?: JwtUser) {
    return this.catalog.home(u?.sub);
  }
}

@Module({ imports: [SyncModule], controllers: [CatalogController], providers: [CatalogService] })
export class CatalogModule {}
