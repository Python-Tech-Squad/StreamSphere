import { ConflictException, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../common/prisma.module';
import { verifyFirebaseIdToken } from './firebase-token';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  async register(email: string, password: string, name?: string) {
    email = email.toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException('Email already registered');
    const user = await this.prisma.user.create({
      data: { email, name, passwordHash: await bcrypt.hash(password, 10), preference: { create: { languages: [], genreIds: [] } } },
    });
    return this.issue(user);
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (user && !user.passwordHash) throw new UnauthorizedException('This account uses Google sign-in. Continue with Google instead.');
    if (!user || !(await bcrypt.compare(password, user.passwordHash!))) throw new UnauthorizedException('Invalid credentials');
    return this.issue(user);
  }

  /**
   * Google sign-in via Firebase Auth: verifies the Firebase ID token, then finds the user by Google uid,
   * links an existing account with the same verified email, or creates a new one.
   */
  async google(idToken: string) {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    if (!projectId) throw new ServiceUnavailableException('Google sign-in is not configured');
    let claims;
    try {
      claims = await verifyFirebaseIdToken(idToken, projectId);
    } catch {
      throw new UnauthorizedException('Google sign-in failed. Please try again.');
    }
    if (claims.firebase?.sign_in_provider !== 'google.com' || !claims.email || claims.email_verified !== true) {
      throw new UnauthorizedException('A verified Google email is required');
    }
    const email = claims.email.toLowerCase();
    // Keep the Google profile photo current; only accept an https URL.
    const avatarUrl = claims.picture && /^https:\/\//.test(claims.picture) ? claims.picture : null;
    const byUid = await this.prisma.user.findUnique({ where: { googleUid: claims.sub } });
    if (byUid)
      return this.issue(
        byUid.avatarUrl === avatarUrl ? byUid : await this.prisma.user.update({ where: { id: byUid.id }, data: { avatarUrl } }),
      );
    const byEmail = await this.prisma.user.findUnique({ where: { email } });
    if (byEmail) {
      if (byEmail.googleUid) throw new ConflictException('This email is linked to a different Google account');
      // Google proved ownership of this email, but the password was never verified, so whoever set it may not be
      // the owner. Remove it on linking; the owner can keep signing in with Google.
      return this.issue(
        await this.prisma.user.update({ where: { id: byEmail.id }, data: { googleUid: claims.sub, passwordHash: null, avatarUrl } }),
      );
    }
    const user = await this.prisma.user.create({
      data: { email, name: claims.name, googleUid: claims.sub, avatarUrl, preference: { create: { languages: [], genreIds: [] } } },
    });
    return this.issue(user);
  }

  private issue(user: { id: string; email: string; name: string | null; role: 'USER' | 'ADMIN' }) {
    const token = this.jwt.sign({ sub: user.id, email: user.email, role: user.role });
    return { token, user: { id: user.id, email: user.email, name: user.name, role: user.role } };
  }
}
