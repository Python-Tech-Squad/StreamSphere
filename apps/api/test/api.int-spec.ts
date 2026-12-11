import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma.module';

/** End-to-end API tests against a real Postgres (TEST_DATABASE_URL). */
describe('API (integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let titleId: number;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
    process.env.JWT_SECRET ??= 'x'.repeat(32);
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.$executeRawUnsafe('TRUNCATE "User", "Title", "Provider", "Genre", "Person", "SyncLog" RESTART IDENTITY CASCADE');
    const provider = await prisma.provider.create({ data: { tmdbId: 8, name: 'Netflix', priority: 1 } });
    await prisma.genre.create({ data: { id: 53, name: 'Thriller' } });
    const t = await prisma.title.create({
      data: {
        tmdbId: 1,
        type: 'MOVIE',
        name: 'Kantara',
        language: 'kn',
        popularity: 99,
        rating: 8.2,
        releaseDate: new Date('2022-09-30'),
        genres: { create: { genreId: 53 } },
        availability: { create: { providerId: provider.id, offerType: 'FLATRATE' } },
      },
    });
    await prisma.title.create({ data: { tmdbId: 2, type: 'SERIES', name: 'Panchayat', language: 'hi', popularity: 50 } });
    titleId = t.id;
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('auth', () => {
    it('registers, rejects duplicates and weak passwords, logs in', async () => {
      const reg = await http().post('/api/v1/auth/register').send({ email: 'Test@Example.com', password: 'password123' }).expect(201);
      expect(reg.body.user.email).toBe('test@example.com');
      expect(reg.body.user.passwordHash).toBeUndefined();
      await http().post('/api/v1/auth/register').send({ email: 'test@example.com', password: 'password123' }).expect(409);
      await http().post('/api/v1/auth/register').send({ email: 'x@example.com', password: 'short' }).expect(400);
      const login = await http().post('/api/v1/auth/login').send({ email: 'test@example.com', password: 'password123' }).expect(200);
      token = login.body.token;
      await http().post('/api/v1/auth/login').send({ email: 'test@example.com', password: 'wrong-pass' }).expect(401);
    });
  });

  describe('catalog', () => {
    it('searches by name, language and type', async () => {
      const r = await http().get('/api/v1/search?q=kant').expect(200);
      expect(r.body.meta.total).toBe(1);
      expect(r.body.data[0]).toMatchObject({ name: 'Kantara', year: 2022, providers: [{ name: 'Netflix' }] });
      expect((await http().get('/api/v1/search?lang=hi').expect(200)).body.data[0].name).toBe('Panchayat');
      expect((await http().get('/api/v1/search?type=SERIES').expect(200)).body.meta.total).toBe(1);
      await http().get('/api/v1/search?limit=500').expect(400);
    });

    it('returns title detail and 404 for unknown ids', async () => {
      const r = await http().get(`/api/v1/titles/${titleId}`).expect(200);
      expect(r.body.genres[0].name).toBe('Thriller');
      expect(r.body.availability[0].provider.name).toBe('Netflix');
      await http().get('/api/v1/titles/999999').expect(404);
      await http().get('/api/v1/titles/99999999999').expect(404);
    });

    it('returns the home feed', async () => {
      const r = await http().get('/api/v1/feed/home').expect(200);
      expect(r.body.trending.length).toBe(2);
    });
  });

  describe('user + watchlist', () => {
    it('requires auth', async () => {
      await http().get('/api/v1/watchlist').expect(401);
      await http().get('/api/v1/me').expect(401);
    });

    it('saves subscriptions and filters "my services"', async () => {
      const providers = (await http().get('/api/v1/providers').expect(200)).body;
      await http()
        .put('/api/v1/me/subscriptions')
        .set('Authorization', `Bearer ${token}`)
        .send({ providerIds: [providers[0].id] })
        .expect(200);
      await http()
        .put('/api/v1/me/subscriptions')
        .set('Authorization', `Bearer ${token}`)
        .send({ providerIds: [424242] })
        .expect(400);
      const mine = await http().get('/api/v1/search?mine=true').set('Authorization', `Bearer ${token}`).expect(200);
      expect(mine.body.data.map((t: any) => t.name)).toEqual(['Kantara']);
    });

    it('adds, updates, lists and removes watchlist items', async () => {
      const auth = { Authorization: `Bearer ${token}` };
      await http().post('/api/v1/watchlist').set(auth).send({ titleId }).expect(201);
      await http().post('/api/v1/watchlist').set(auth).send({ titleId: 999999 }).expect(404);
      await http().patch(`/api/v1/watchlist/${titleId}`).set(auth).send({ status: 'WATCHED' }).expect(200);
      const list = await http().get('/api/v1/watchlist?status=WATCHED').set(auth).expect(200);
      expect(list.body[0].title.providers[0].owned).toBe(true);
      expect((await http().get(`/api/v1/titles/${titleId}`).set(auth)).body.inWatchlist).toBe('WATCHED');
      await http().delete(`/api/v1/watchlist/${titleId}`).set(auth).expect(204);
      expect((await http().get('/api/v1/watchlist').set(auth)).body).toEqual([]);
    });
  });

  describe('admin', () => {
    it('forbids non-admins and allows admins', async () => {
      const auth = { Authorization: `Bearer ${token}` };
      await http().get('/api/v1/admin/stats').set(auth).expect(403);
      await prisma.user.update({ where: { email: 'test@example.com' }, data: { role: 'ADMIN' } });
      const r = await http().get('/api/v1/admin/stats').set(auth).expect(200);
      expect(r.body).toMatchObject({ titles: 2, providers: 1, users: 1 });
    });
  });
});
