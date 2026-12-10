import { Controller, Get, Module, NotFoundException, Param, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { TitleType } from '@prisma/client';
import { CatalogService } from './catalog.service';
import { CurrentUser, JwtUser, OptionalJwtGuard } from '../common/auth.guards';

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
  constructor(private catalog: CatalogService) {}

  @Get('providers') providers() {
    return this.catalog.providers();
  }
  @Get('genres') genres() {
    return this.catalog.genres();
  }

  @Get('search')
  search(@Query() q: SearchQuery, @CurrentUser() u?: JwtUser) {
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

@Module({ controllers: [CatalogController], providers: [CatalogService] })
export class CatalogModule {}
