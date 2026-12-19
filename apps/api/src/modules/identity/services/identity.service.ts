import { ConflictException, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { prisma } from '@storeway/database';
import { ACCESS_TTL_SECONDS, signAccessToken } from '../../../common/auth/token';
import { getAccessSecret } from '../../../common/auth/secrets';
import { burnPasswordCheck, hashPassword, verifyPassword } from './password';
import { REFRESH_TTL_SECONDS, generateRefreshToken, hashRefreshToken } from './refresh-token';

const MAX_FAILED_LOGINS = 5;
const LOCK_MS = 15 * 60 * 1000;
/** A refresh token used twice within this window is treated as a double click, not theft. */
const REUSE_GRACE_MS = 10_000;

export interface Session {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshMaxAge: number;
  user: { id: string; email: string; name: string | null; emailVerified: boolean };
}

@Injectable()
export class IdentityService {
  async register(input: { email: string; password: string; name?: string }, userAgent?: string): Promise<Session> {
    const exists = await prisma.user.findUnique({ where: { email: input.email } });
    if (exists) throw new ConflictException('An account with this email already exists');
    const passwordHash = await hashPassword(input.password);
    try {
      const user = await prisma.user.create({ data: { email: input.email, name: input.name, passwordHash } });
      return this.issueSession(user, userAgent);
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException('An account with this email already exists');
      throw e;
    }
  }

  async login(email: string, password: string, userAgent?: string): Promise<Session> {
    const invalid = () => new UnauthorizedException('Invalid email or password');
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      await burnPasswordCheck(password);
      throw invalid();
    }
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      throw new HttpException('Too many failed attempts. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (!(await verifyPassword(password, user.passwordHash))) {
      const failed = user.failedLogins + 1;
      const lock = failed >= MAX_FAILED_LOGINS;
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLogins: lock ? 0 : failed, lockedUntil: lock ? new Date(Date.now() + LOCK_MS) : null },
      });
      throw invalid();
    }
    if (user.failedLogins || user.lockedUntil) {
      await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
    }
    return this.issueSession(user, userAgent);
  }

  /**
   * Rotates the refresh token: the old one is revoked and a new one issued. Presenting an
   * already-revoked token (outside the grace window) means it leaked, so every session of that
   * user is revoked.
   */
  async refresh(rawToken: string, userAgent?: string): Promise<Session> {
    const tokenHash = hashRefreshToken(rawToken);
    const row = await prisma.refreshToken.findUnique({ where: { tokenHash }, include: { user: true } });
    if (!row) throw new UnauthorizedException();
    if (row.revokedAt) {
      if (Date.now() - row.revokedAt.getTime() > REUSE_GRACE_MS) {
        await prisma.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      throw new UnauthorizedException();
    }
    if (row.expiresAt.getTime() <= Date.now()) throw new UnauthorizedException();

    // revoke only if still active, so two parallel refreshes cannot both succeed
    const revoked = await prisma.refreshToken.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count === 0) throw new UnauthorizedException();
    return this.issueSession(row.user, userAgent);
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashRefreshToken(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, emailVerifiedAt: true } });
    if (!user) throw new UnauthorizedException();
    return { id: user.id, email: user.email, name: user.name, emailVerified: !!user.emailVerifiedAt };
  }

  private async issueSession(user: { id: string; email: string; name: string | null; emailVerifiedAt?: Date | null }, userAgent?: string): Promise<Session> {
    const refreshToken = generateRefreshToken();
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000),
        userAgent: userAgent?.slice(0, 200),
      },
    });
    return {
      accessToken: signAccessToken(user.id, getAccessSecret()),
      expiresIn: ACCESS_TTL_SECONDS,
      refreshToken,
      refreshMaxAge: REFRESH_TTL_SECONDS,
      user: { id: user.id, email: user.email, name: user.name, emailVerified: !!user.emailVerifiedAt },
    };
  }
}
