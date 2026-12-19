import { BadGatewayException, BadRequestException, Body, Controller, Get, Headers, Post, Put } from '@nestjs/common';
import { assertInternalKey } from '../common/auth/internal-guard';
import { mailerConfigured, sendMail } from '../mail/mailer';
import { publicUrl } from '../mail/public-url';
import { readPlatformSettings, writePlatformSettings } from './platform-settings';

const state = () => ({ ...readPlatformSettings(), emailConfigured: mailerConfigured() });

@Controller('platform-settings')
export class PlatformSettingsController {
  /** Not secret: the sign-in pages need to know whether verification is on. */
  @Get()
  get() { return state(); }

  /** Admin only. The gateway adds the key after checking the admin session. */
  @Put()
  put(@Headers('x-internal-key') key: string | undefined, @Body() body: { requireEmailVerification?: unknown }) {
    assertInternalKey(key);
    if (typeof body?.requireEmailVerification !== 'boolean') throw new BadRequestException('requireEmailVerification must be true or false');
    if (body.requireEmailVerification && !mailerConfigured()) {
      throw new BadRequestException('Set up email first: add SMTP_HOST, SMTP_USER, SMTP_PASS and MAIL_FROM to .env, restart the app, and send a test email. Otherwise nobody could verify and everyone would be locked out.');
    }
    writePlatformSettings({ requireEmailVerification: body.requireEmailVerification });
    return state();
  }

  @Post('test-email')
  async test(@Headers('x-internal-key') key: string | undefined, @Body() body: { to?: unknown }) {
    assertInternalKey(key);
    const to = typeof body?.to === 'string' ? body.to.trim() : '';
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to)) throw new BadRequestException('Enter a valid email address');
    try {
      await sendMail({ to, subject: 'Storeway test email', text: `This is a test email from ${publicUrl()}. If you can read it, email sending works.` });
    } catch (e) {
      throw new BadGatewayException(e instanceof Error ? e.message : 'The email could not be sent');
    }
    return { ok: true };
  }
}
