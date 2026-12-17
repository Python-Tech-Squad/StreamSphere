/** Usage: npm run sync [-- pages]   — runs a one-off catalog sync from TMDB. */
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma.module';
import { SyncService } from './sync.service';

@Module({ imports: [PrismaModule], providers: [SyncService] })
class SyncCliModule {}

async function main() {
  const app = await NestFactory.createApplicationContext(SyncCliModule, { logger: ['log', 'warn', 'error'] });
  const pages = process.argv[2] ? Number(process.argv[2]) : undefined;
  await app.get(SyncService).run(pages);
  await app.close();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
