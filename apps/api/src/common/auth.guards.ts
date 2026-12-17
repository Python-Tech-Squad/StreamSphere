import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from './prisma.module';

export interface JwtUser {
  sub: string;
  email: string;
  role: 'USER' | 'ADMIN';
}

function readToken(req: any): string | undefined {
  const [type, token] = (req.headers.authorization ?? '').split(' ');
  return type === 'Bearer' ? token : undefined;
}

/** Requires a valid JWT. */
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private jwt: JwtService) {}
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const token = readToken(req);
    if (!token) throw new UnauthorizedException();
    try {
      req.user = this.jwt.verify<JwtUser>(token);
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}

/** Attaches the user when a valid JWT is present; never blocks. */
@Injectable()
export class OptionalJwtGuard implements CanActivate {
  constructor(private jwt: JwtService) {}
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const token = readToken(req);
    if (token) {
      try {
        req.user = this.jwt.verify<JwtUser>(token);
      } catch {
        /* ignore */
      }
    }
    return true;
  }
}

/** Use after JwtGuard. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}
  async canActivate(ctx: ExecutionContext) {
    const id = ctx.switchToHttp().getRequest().user?.sub;
    const user = id && (await this.prisma.user.findUnique({ where: { id }, select: { role: true } }));
    if (!user || user.role !== 'ADMIN') throw new ForbiddenException();
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): JwtUser | undefined => ctx.switchToHttp().getRequest().user,
);
