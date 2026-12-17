import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AdminGuard, JwtGuard, OptionalJwtGuard } from './auth.guards';

const ctx = (req: any) => ({ switchToHttp: () => ({ getRequest: () => req }) }) as any;

describe('auth guards', () => {
  const jwt = new JwtService({ secret: 's'.repeat(32) });
  const token = jwt.sign({ sub: 'u1', email: 'a@b.com', role: 'ADMIN' });

  it('JwtGuard accepts a valid token and rejects missing/invalid ones', () => {
    const req: any = { headers: { authorization: `Bearer ${token}` } };
    expect(new JwtGuard(jwt).canActivate(ctx(req))).toBe(true);
    expect(req.user.sub).toBe('u1');
    expect(() => new JwtGuard(jwt).canActivate(ctx({ headers: {} }))).toThrow(UnauthorizedException);
    expect(() => new JwtGuard(jwt).canActivate(ctx({ headers: { authorization: 'Bearer nope' } }))).toThrow(UnauthorizedException);
  });

  it('OptionalJwtGuard never blocks', () => {
    const req: any = { headers: { authorization: 'Bearer nope' } };
    expect(new OptionalJwtGuard(jwt).canActivate(ctx(req))).toBe(true);
    expect(req.user).toBeUndefined();
  });

  it('AdminGuard trusts the database role, not the token role', async () => {
    const prisma: any = { user: { findUnique: jest.fn().mockResolvedValue({ role: 'USER' }) } };
    await expect(new AdminGuard(prisma).canActivate(ctx({ user: { sub: 'u1', role: 'ADMIN' } }))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    prisma.user.findUnique.mockResolvedValue({ role: 'ADMIN' });
    await expect(new AdminGuard(prisma).canActivate(ctx({ user: { sub: 'u1' } }))).resolves.toBe(true);
  });
});
