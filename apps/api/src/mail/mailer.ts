import { randomBytes } from 'node:crypto';
import net from 'node:net';
import tls from 'node:tls';

/**
 * A small SMTP sender with no dependencies. It speaks implicit TLS (port 465) or STARTTLS
 * (port 587) and always checks the server certificate. A password is never sent without TLS,
 * except to a server on this same machine.
 */
export interface MailConfig { host: string; port: number; secure: boolean; user?: string; pass?: string; from: string }
export interface MailInput { to: string; subject: string; text: string; html?: string }

const LOCAL = /^(localhost|127\.0\.0\.1|::1)$/;
type Env = Record<string, string | undefined>;

export function mailConfig(env: Env = process.env): MailConfig | null {
  const host = env.SMTP_HOST?.trim();
  if (!host) return null;
  const port = Number(env.SMTP_PORT) || 587;
  const secure = env.SMTP_SECURE ? env.SMTP_SECURE === 'true' : port === 465;
  const user = env.SMTP_USER || undefined;
  const pass = env.SMTP_PASS || undefined;
  const from = env.MAIL_FROM || user || (LOCAL.test(host) ? 'Storeway <no-reply@localhost>' : '');
  return from ? { host, port, secure, user, pass, from } : null;
}
export const mailerConfigured = (env: Env = process.env) => mailConfig(env) !== null;

interface Reply { code: number; lines: string[] }

class Smtp {
  private buf = '';
  private lines: string[] = [];
  private queue: Reply[] = [];
  private waiter: { res: (r: Reply) => void; rej: (e: Error) => void } | null = null;
  private failure: Error | null = null;

  constructor(readonly sock: net.Socket) {
    sock.setTimeout(20_000, () => sock.destroy(new Error('The mail server took too long to answer.')));
    sock.on('data', this.onData);
    sock.on('error', this.onError);
    sock.on('close', this.onClose);
  }
  unbind() {
    this.sock.off('data', this.onData);
    this.sock.off('error', this.onError);
    this.sock.off('close', this.onClose);
  }
  private onData = (d: Buffer) => {
    this.buf += d.toString('utf8');
    let i: number;
    while ((i = this.buf.indexOf('\n')) >= 0) {
      const line = this.buf.slice(0, i).replace(/\r$/, '');
      this.buf = this.buf.slice(i + 1);
      this.lines.push(line);
      if (/^\d{3}( |$)/.test(line)) {
        const r = { code: Number(line.slice(0, 3)), lines: this.lines };
        this.lines = [];
        if (this.waiter) { const w = this.waiter; this.waiter = null; w.res(r); } else this.queue.push(r);
      }
    }
  };
  private onError = (e: Error) => {
    this.failure ??= e;
    if (this.waiter) { const w = this.waiter; this.waiter = null; w.rej(e); }
  };
  private onClose = () => this.onError(new Error('The mail server closed the connection.'));

  reply(): Promise<Reply> {
    const r = this.queue.shift();
    if (r) return Promise.resolve(r);
    if (this.failure) return Promise.reject(this.failure);
    return new Promise((res, rej) => { this.waiter = { res, rej }; });
  }
  async cmd(line: string, ok: number[], secret = false): Promise<Reply> {
    this.sock.write(line + '\r\n');
    const r = await this.reply();
    if (!ok.includes(r.code)) throw new Error(`Mail server said ${r.code}${secret ? '' : ` after "${line.split(' ')[0]}"`}: ${r.lines.join(' ').slice(0, 200)}`);
    return r;
  }
}

const bare = (s: string) => {
  const m = /<([^<>]+)>/.exec(s);
  const a = (m ? m[1] : s).trim();
  return /^[^\s<>]+@[^\s<>]+$/.test(a) ? a : '';
};
const header = (v: string) => {
  const s = v.replace(/[\r\n]+/g, ' ');
  return /^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString('base64')}?=`;
};
const fromHeader = (from: string) => {
  const m = /^(.*?)\s*<([^<>]+)>\s*$/.exec(from.replace(/[\r\n]+/g, ' '));
  return m && m[1] ? `${header(m[1].replace(/^"|"$/g, ''))} <${m[2]}>` : `<${bare(from)}>`;
};
const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n');

export function buildMessage(cfg: MailConfig, m: MailInput, domain: string): string {
  const id = `<${randomBytes(12).toString('hex')}@${domain}>`;
  const head = [
    `From: ${fromHeader(cfg.from)}`, `To: <${bare(m.to)}>`, `Subject: ${header(m.subject)}`,
    `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, `Message-ID: ${id}`, 'MIME-Version: 1.0',
  ];
  let body: string;
  if (m.html) {
    const bd = `=_sw_${randomBytes(12).toString('hex')}`;
    head.push(`Content-Type: multipart/alternative; boundary="${bd}"`);
    body = [`--${bd}`, 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(m.text),
      `--${bd}`, 'Content-Type: text/html; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64(m.html), `--${bd}--`, ''].join('\r\n');
  } else {
    head.push('Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64');
    body = b64(m.text) + '\r\n';
  }
  return head.join('\r\n') + '\r\n\r\n' + body;
}

function open(cfg: MailConfig): Promise<net.Socket> {
  return new Promise((res, rej) => {
    const s: net.Socket = cfg.secure
      ? tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host }, () => res(s))
      : net.connect({ host: cfg.host, port: cfg.port }, () => res(s));
    s.once('error', rej);
    s.setTimeout(20_000, () => s.destroy(new Error('Could not reach the mail server.')));
  });
}

export async function sendMail(m: MailInput, cfg: MailConfig | null = mailConfig(), domain = 'storeway.local'): Promise<void> {
  if (!cfg) throw new Error('Email is not set up on this server. Add SMTP_HOST and MAIL_FROM to .env and restart.');
  const to = bare(m.to);
  const from = bare(cfg.from);
  if (!to || !from) throw new Error('That is not a valid email address.');
  let sock = await open(cfg);
  let s = new Smtp(sock);
  try {
    const hello = await s.reply();
    if (hello.code !== 220) throw new Error(`Mail server refused the connection (${hello.code}).`);
    let caps = await s.cmd(`EHLO ${domain}`, [250]);
    let encrypted = cfg.secure;
    if (!encrypted && caps.lines.some((l) => /^250[ -]STARTTLS/i.test(l))) {
      await s.cmd('STARTTLS', [220]);
      s.unbind();
      const t = tls.connect({ socket: sock, servername: cfg.host });
      await new Promise<void>((res, rej) => { t.once('secureConnect', () => res()); t.once('error', rej); });
      sock = t;
      s = new Smtp(t);
      encrypted = true;
      caps = await s.cmd(`EHLO ${domain}`, [250]);
    }
    if (cfg.user && cfg.pass) {
      if (!encrypted && !LOCAL.test(cfg.host)) throw new Error('Refusing to send the mail password without encryption. Use port 465, or port 587 with STARTTLS.');
      const auth = caps.lines.find((l) => /^250[ -]AUTH/i.test(l)) ?? '';
      if (/\bPLAIN\b/i.test(auth)) await s.cmd('AUTH PLAIN ' + Buffer.from(`\0${cfg.user}\0${cfg.pass}`).toString('base64'), [235], true);
      else if (/\bLOGIN\b/i.test(auth)) {
        await s.cmd('AUTH LOGIN', [334], true);
        await s.cmd(Buffer.from(cfg.user).toString('base64'), [334], true);
        await s.cmd(Buffer.from(cfg.pass).toString('base64'), [235], true);
      } else throw new Error('The mail server does not offer a password sign-in we support (PLAIN or LOGIN).');
    }
    await s.cmd(`MAIL FROM:<${from}>`, [250]);
    await s.cmd(`RCPT TO:<${to}>`, [250, 251]);
    await s.cmd('DATA', [354]);
    await s.cmd(buildMessage(cfg, m, domain).replace(/^\./gm, '..') + '\r\n.', [250]);
    await s.cmd('QUIT', [221]).catch(() => undefined);
  } finally {
    sock.destroy();
  }
}
