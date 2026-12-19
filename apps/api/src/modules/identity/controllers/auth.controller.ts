import { BadRequestException, Body, Controller, Get, HttpCode, Post, Req, Res, UnauthorizedException, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { SessionGuard } from '../../access-control/guards/auth.guard';
import type { HttpRequest, HttpResponse } from '../../../common/auth/http';
import { readPlatformSettings } from '../../../platform/platform-settings';
import { EmailVerificationService } from '../services/email-verification.service';
import { IdentityService } from '../services/identity.service';
import type { Session } from '../services/identity.service';
import { REFRESH_COOKIE, clearRefreshCookie, parseCookies, refreshCookie } from '../services/cookies';
import { validateCredentials } from '../validators/auth.validators';

const secure = () => process.env.NODE_ENV === 'production';
const ua = (req: HttpRequest) => (Array.isArray(req.headers['user-agent']) ? req.headers['user-agent'][0] : req.headers['user-agent']);
const limit = { default: { limit: 10, ttl: 60_000 } };

@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(private readonly identity: IdentityService, private readonly verification: EmailVerificationService) {}

  /** The refresh token travels only in an HttpOnly cookie; the body carries the short-lived access token. */
  private respond(res: HttpResponse, s: Session) {
    res.setHeader('Set-Cookie', refreshCookie(s.refreshToken, s.refreshMaxAge, secure()));
    return { accessToken: s.accessToken, expiresIn: s.expiresIn, user: s.user, verificationRequired: readPlatformSettings().requireEmailVerification };
  }

  @Post('register')
  @Throttle(limit)
  async register(@Body() body: Record<string, unknown>, @Req() req: HttpRequest, @Res({ passthrough: true }) res: HttpResponse) {
    const v = validateCredentials(body, { requireStrong: true });
    if (!v.ok) throw new BadRequestException({ message: 'Invalid input', errors: v.errors });
    const session = await this.identity.register(v.value, ua(req));
    if (readPlatformSettings().requireEmailVerification) {
      // do not make the person wait for the mail server, and never fail sign-up because of it
      void this.verification.send(session.user).catch((e: unknown) => console.error('[mail] verification email failed:', e instanceof Error ? e.message : e));
    }
    return this.respond(res, session);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle(limit)
  async login(@Body() body: Record<string, unknown>, @Req() req: HttpRequest, @Res({ passthrough: true }) res: HttpResponse) {
    const v = validateCredentials(body, { requireStrong: false });
    if (!v.ok) throw new BadRequestException({ message: 'Invalid input', errors: v.errors });
    return this.respond(res, await this.identity.login(v.value.email, v.value.password, ua(req)));
  }

  @Post('refresh')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async refresh(@Req() req: HttpRequest, @Res({ passthrough: true }) res: HttpResponse) {
    const token = parseCookies(req.headers.cookie)[REFRESH_COOKIE];
    if (!token) throw new UnauthorizedException();
    try {
      return this.respond(res, await this.identity.refresh(token, ua(req)));
    } catch (e) {
      res.setHeader('Set-Cookie', clearRefreshCookie(secure()));
      throw e;
    }
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: HttpRequest, @Res({ passthrough: true }) res: HttpResponse) {
    await this.identity.logout(parseCookies(req.headers.cookie)[REFRESH_COOKIE]);
    res.setHeader('Set-Cookie', clearRefreshCookie(secure()));
  }

  @Get('me')
  @UseGuards(SessionGuard)
  async me(@Req() req: HttpRequest) {
    return { ...(await this.identity.me(req.user!.id)), verificationRequired: readPlatformSettings().requireEmailVerification };
  }

  /** The link in the email lands on /verify-email, which posts the token here. No sign-in needed, so it works from any device. */
  @Post('verify-email')
  @HttpCode(200)
  @Throttle(limit)
  async verifyEmail(@Body() body: { token?: unknown }) {
    await this.verification.verify(typeof body?.token === 'string' ? body.token : '');
    return { ok: true };
  }

  @Post('resend-verification')
  @HttpCode(200)
  @UseGuards(SessionGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async resend(@Req() req: HttpRequest) {
    const user = await this.identity.me(req.user!.id);
    if (user.emailVerified) return { verified: true };
    await this.verification.send(user);
    return { sent: true };
  }
}
