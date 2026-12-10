import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const jwt = new JwtService({ secret: 's'.repeat(32) });
  const prisma: any = { user: { findUnique: jest.fn(), create: jest.fn() } };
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
});
