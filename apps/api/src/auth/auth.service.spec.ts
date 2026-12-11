import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import * as fb from './firebase-token';

describe('AuthService', () => {
  const jwt = new JwtService({ secret: 's'.repeat(32) });
  const prisma: any = { user: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() } };
  const svc = new AuthService(prisma, jwt);

  beforeEach(() => jest.resetAllMocks());

  it('registers a new user with a hashed password and lower-cased email', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(({ data }: any) => ({ id: 'u1', role: 'USER', ...data }));
    const res = await svc.register('A@B.com', 'password123');
    const data = prisma.user.create.mock.calls[0][0].data;
    expect(data.email).toBe('a@b.com');
    expect(await bcrypt.compare('password123', data.passwordHash)).toBe(true);
    expect(res.user).not.toHaveProperty('passwordHash');
    expect(jwt.verify(res.token).sub).toBe('u1');
  });

  it('rejects a duplicate email', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u1' });
    await expect(svc.register('a@b.com', 'password123')).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a wrong password', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', passwordHash: await bcrypt.hash('right-pass', 4) });
    await expect(svc.login('a@b.com', 'wrong-pass')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an unknown email', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(svc.login('x@b.com', 'whatever1')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  describe('google', () => {
    const claims = { sub: 'g1', email: 'A@B.com', email_verified: true, name: 'A', firebase: { sign_in_provider: 'google.com' } };
    let verify: jest.SpyInstance;
    beforeEach(() => {
      process.env.FIREBASE_PROJECT_ID = 'p';
      verify = jest.spyOn(fb, 'verifyFirebaseIdToken').mockResolvedValue(claims as any);
    });
    afterEach(() => verify.mockRestore());

    it('creates a passwordless user on first Google sign-in', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockImplementation(({ data }: any) => ({ id: 'u2', role: 'USER', ...data }));
      const res = await svc.google('x'.repeat(30));
      expect(prisma.user.create.mock.calls[0][0].data).toMatchObject({ email: 'a@b.com', googleUid: 'g1' });
      expect(res.token).toBeDefined();
    });

    it('links an existing email account', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'u1', email: 'a@b.com', googleUid: null });
      prisma.user.update.mockResolvedValue({ id: 'u1', email: 'a@b.com', role: 'USER', name: null });
      await svc.google('x'.repeat(30));
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { googleUid: 'g1', passwordHash: null, avatarUrl: null },
      });
    });

    it('refuses an email already linked to another Google account', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'u1', googleUid: 'other' });
      await expect(svc.google('x'.repeat(30))).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects unverified emails and invalid tokens', async () => {
      verify.mockResolvedValueOnce({ ...claims, email_verified: false } as any);
      await expect(svc.google('x'.repeat(30))).rejects.toBeInstanceOf(UnauthorizedException);
      verify.mockRejectedValueOnce(new Error('Bad signature'));
      await expect(svc.google('x'.repeat(30))).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('tells password users with a Google-only account to use Google', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u3', passwordHash: null });
      await expect(svc.login('a@b.com', 'whatever')).rejects.toThrow(/Google/);
    });
  });
});
