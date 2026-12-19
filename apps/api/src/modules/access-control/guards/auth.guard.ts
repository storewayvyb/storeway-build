import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { prisma } from '@storeway/database';
import type { HttpRequest } from '../../../common/auth/http';
import { readPlatformSettings } from '../../../platform/platform-settings';
import { getAccessSecret } from '../../../common/auth/secrets';
import { verifyAccessToken } from '../../../common/auth/token';

/** Requires a valid Bearer access token and puts the user id on the request. Used by the sign-in routes themselves. */
@Injectable()
export class SessionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<HttpRequest>();
    const header = req.headers.authorization;
    const raw = Array.isArray(header) ? header[0] : header;
    if (!raw || !raw.startsWith('Bearer ')) throw new UnauthorizedException();
    const claims = verifyAccessToken(raw.slice(7), getAccessSecret());
    if (!claims) throw new UnauthorizedException();
    req.user = { id: claims.sub };
    return true;
  }
}

/**
 * Same as SessionGuard, and when the admin has turned on "Require email verification" it also
 * blocks accounts that have not verified yet (403, code email_not_verified).
 */
@Injectable()
export class AuthGuard extends SessionGuard {
  override canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    super.canActivate(context);
    if (!readPlatformSettings().requireEmailVerification) return true;
    const req = context.switchToHttp().getRequest<HttpRequest>();
    return prisma.user.findUnique({ where: { id: req.user!.id }, select: { emailVerifiedAt: true } }).then((u) => {
      if (!u) throw new UnauthorizedException();
      if (!u.emailVerifiedAt) throw new ForbiddenException({ statusCode: 403, message: 'Please verify your email to continue.', code: 'email_not_verified' });
      return true;
    });
  }
}
