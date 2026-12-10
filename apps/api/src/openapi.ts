/** Writes the versioned OpenAPI spec to docs/api/v1/openapi.json (no DB needed). */
import 'reflect-metadata';
import { writeFileSync } from 'fs';
import { join } from 'path';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

process.env.JWT_SECRET ??= 'x'.repeat(32);

async function main() {
  const { AppModule } = await import('./app.module');
  const { PrismaService } = await import('./common/prisma.module');
  PrismaService.prototype.onModuleInit = async () => undefined; // don't connect
  const app = await NestFactory.create(AppModule, { logger: ['error'], abortOnError: false });
  app.setGlobalPrefix('api/v1');
  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('StreamSphere API').setVersion('1.0').addBearerAuth().build(),
  );
  const out = join(__dirname, '../../../docs/api/v1/openapi.json');
  writeFileSync(out, JSON.stringify(doc, null, 2) + '\n');
  console.log(`Wrote ${out}`);
  await app.close();
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
