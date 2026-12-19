import { BadRequestException, HttpException, HttpStatus, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { prisma } from '@storeway/database';
import { createHash, randomBytes } from 'node:crypto';
import { mailerConfigured, sendMail } from '../../../mail/mailer';
import { publicUrl } from '../../../mail/public-url';

const TTL_MS = 24 * 60 * 60 * 1000;
const COOLDOWN_MS = 60 * 1000;
const hash = (t: string) => createHash('sha256').update(t).digest('hex');
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

@Injectable()
export class EmailVerificationService {
  /** Emails a fresh link. Only the hash of the token is stored. */
  async send(user: { id: string; email: string; name: string | null }): Promise<void> {
    if (!mailerConfigured()) throw new ServiceUnavailableException('Email is not set up on this server yet. Please contact the platform admin.');
    const recent = await prisma.emailVerification.findFirst({
      where: { userId: user.id, usedAt: null, createdAt: { gt: new Date(Date.now() - COOLDOWN_MS) } },
    });
    if (recent) throw new HttpException('A verification email was just sent. Wait a minute before asking for another.', HttpStatus.TOO_MANY_REQUESTS);
    const raw = randomBytes(32).toString('base64url');
    const row = await prisma.emailVerification.create({ data: { userId: user.id, tokenHash: hash(raw), expiresAt: new Date(Date.now() + TTL_MS) } });
    const link = `${publicUrl()}/verify-email?token=${raw}`;
    const hi = user.name ? `Hi ${user.name},` : 'Hi,';
    try {
      await sendMail({
        to: user.email,
        subject: 'Verify your email for Storeway',
        text: `${hi}\n\nConfirm your email address to start using your Storeway dashboard:\n\n${link}\n\nThis link works for 24 hours. If you did not create a Storeway account, ignore this email.`,
        html: `<div style="font-family:system-ui,Segoe UI,Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#10231b"><h2 style="margin:0 0 12px">Verify your email</h2><p>${esc(hi)}</p><p>Confirm your email address to start using your Storeway dashboard.</p><p style="margin:26px 0"><a href="${esc(link)}" style="background:#0f9d58;color:#fff;text-decoration:none;padding:14px 26px;border-radius:12px;font-weight:600;display:inline-block">Verify my email</a></p><p style="color:#5c6f66;font-size:13px">Or paste this link into your browser:<br>${esc(link)}</p><p style="color:#5c6f66;font-size:13px">The link works for 24 hours. If you did not create a Storeway account, ignore this email.</p></div>`,
      });
    } catch (e) {
      await prisma.emailVerification.delete({ where: { id: row.id } }).catch(() => undefined);
      throw e;
    }
  }

  async verify(rawToken: string): Promise<void> {
    const bad = () => new BadRequestException('This verification link is invalid or has expired. Sign in and ask for a new one.');
    if (!rawToken || rawToken.length > 200) throw bad();
    const row = await prisma.emailVerification.findUnique({ where: { tokenHash: hash(rawToken) } });
    if (!row || row.usedAt || row.expiresAt.getTime() <= Date.now()) throw bad();
    const now = new Date();
    await prisma.$transaction([
      prisma.user.update({ where: { id: row.userId }, data: { emailVerifiedAt: now } }),
      prisma.emailVerification.updateMany({ where: { userId: row.userId, usedAt: null }, data: { usedAt: now } }),
    ]);
  }
}
