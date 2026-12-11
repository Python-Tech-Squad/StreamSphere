import { Controller, Get, HttpCode, Module, Post, UseGuards } from '@nestjs/common';
import { PrismaService } from '../common/prisma.module';
import { AdminGuard, JwtGuard } from '../common/auth.guards';
import { SyncService } from './sync.service';

@Controller('admin')
@UseGuards(JwtGuard, AdminGuard)
export class AdminController {
  constructor(
    private sync: SyncService,
    private prisma: PrismaService,
  ) {}

  @Post('sync')
  @HttpCode(202)
  start() {
    if (this.sync.isRunning) return { started: false, message: 'Sync already running' };
    this.sync.run().catch(() => undefined); // runs in background; result goes to sync logs
    return { started: true };
  }

  @Get('sync-logs')
  logs() {
    return this.prisma.syncLog.findMany({ orderBy: { startedAt: 'desc' }, take: 20 });
  }

  @Get('stats')
  async stats() {
    const [titles, providers, users] = await Promise.all([
      this.prisma.title.count(),
      this.prisma.provider.count(),
      this.prisma.user.count(),
    ]);
    return { titles, providers, users, syncRunning: this.sync.isRunning };
  }
}

@Module({ controllers: [AdminController], providers: [SyncService], exports: [SyncService] })
export class SyncModule {}
