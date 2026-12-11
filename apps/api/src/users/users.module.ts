import { BadRequestException, Body, Controller, Get, Module, Patch, Put, UseGuards } from '@nestjs/common';
import { ArrayMaxSize, IsArray, IsInt, IsString } from 'class-validator';
import { PrismaService } from '../common/prisma.module';
import { CurrentUser, JwtGuard, JwtUser } from '../common/auth.guards';

class PreferencesDto {
  @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) languages: string[];
  @IsArray() @ArrayMaxSize(30) @IsInt({ each: true }) genreIds: number[];
}
class SubscriptionsDto {
  @IsArray() @ArrayMaxSize(50) @IsInt({ each: true }) providerIds: number[];
}

@Controller('me')
@UseGuards(JwtGuard)
export class MeController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async me(@CurrentUser() u: JwtUser) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: u.sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        avatarUrl: true,
        googleUid: true,
        passwordHash: true,
        preference: true,
        subscriptions: { select: { provider: true } },
      },
    });
    const { googleUid, passwordHash, ...rest } = user;
    // Expose only which sign-in methods exist, never the hash or the Google uid.
    return { ...rest, signIn: { google: !!googleUid, password: !!passwordHash }, subscriptions: user.subscriptions.map((s) => s.provider) };
  }

  @Patch('preferences')
  preferences(@CurrentUser() u: JwtUser, @Body() dto: PreferencesDto) {
    return this.prisma.userPreference.upsert({
      where: { userId: u.sub },
      update: dto,
      create: { userId: u.sub, ...dto },
    });
  }

  @Put('subscriptions')
  async subscriptions(@CurrentUser() u: JwtUser, @Body() dto: SubscriptionsDto) {
    const ids = [...new Set(dto.providerIds)];
    if ((await this.prisma.provider.count({ where: { id: { in: ids } } })) !== ids.length) {
      throw new BadRequestException('Unknown provider id');
    }
    await this.prisma.$transaction([
      this.prisma.userSubscription.deleteMany({ where: { userId: u.sub } }),
      this.prisma.userSubscription.createMany({
        data: [...new Set(dto.providerIds)].map((providerId) => ({ userId: u.sub, providerId })),
        skipDuplicates: true,
      }),
    ]);
    return { providerIds: dto.providerIds };
  }
}

@Module({ controllers: [MeController] })
export class UsersModule {}
