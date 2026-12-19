'use strict';
// Admin login + CMS routes for the Storeway gateway. Returns true when it has answered the request.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { Transform } = require('node:stream');

const MEDIA = () => process.env.MEDIA_DIR || path.join(__dirname, '..', 'media');
const DAYS = 7;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const sign = (exp) => crypto.createHmac('sha256', process.env.ADMIN_PASSWORD + '|' + (process.env.INTERNAL_API_KEY || '')).update(String(exp)).digest('hex');
function authed(req) {
  const m = /(?:^|;\s*)sw_admin=(\d+)\.([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '');
  return !!m && +m[1] > Date.now() && same(m[2], sign(m[1]));
}
let fails = 0, lockedUntil = 0;
const send = (res, code, body, type = 'text/html; charset=utf-8', extra = {}) => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-frame-options': 'DENY', ...extra });
  res.end(body); return true;
};
const json = (res, code, obj) => send(res, code, JSON.stringify(obj), 'application/json');
const go = (res, to, extra = {}) => send(res, 302, '', 'text/plain', { location: to, ...extra });
const loginPage = (msg) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Storeway admin</title>
<style>body{font:16px system-ui;background:#0b3b2b;display:grid;place-items:center;min-height:100vh;margin:0}form{background:#fff;padding:28px;border-radius:20px;width:min(340px,84vw);display:grid;gap:14px}h1{margin:0;font-size:22px;color:#0b3b2b}input,button{font:inherit;padding:13px;border-radius:12px;border:1px solid #dce5e0}button{background:#17a34a;color:#fff;border:0;font-weight:600}p{margin:0;color:#c62828;font-size:14px}</style>
<form method="post" action="/admin/login"><h1>Storeway admin</h1>${msg ? `<p>${msg}</p>` : ''}${process.env.ADMIN_EMAIL ? '<input type="email" name="email" placeholder="Admin email" autocomplete="username" required>' : ''}<input type="password" name="password" placeholder="Admin password" autocomplete="current-password" required><button>Sign in</button></form>`;

const KINDS = {
  video: { max: 50, names: { mp4: 'hero-video.mp4', webm: 'hero-video.webm' } },
  poster: { max: 8, names: { jpg: 'hero-poster.jpg', png: 'hero-poster.png', webp: 'hero-poster.webp' } },
  logo: { max: 5, names: { png: 'logo.png' } },
  login: { max: 8, names: { jpg: 'login.jpg', png: 'login.png', webp: 'login.webp' } },
};
function sniff(h) {
  const s = (a, b) => h.toString('latin1', a, b);
  if (s(4, 8) === 'ftyp') return 'mp4';
  if (h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3) return 'webm';
  if (h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return 'jpg';
  if (h[0] === 0x89 && s(1, 4) === 'PNG') return 'png';
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return 'webp';
  return null;
}
const current = (k) => Object.values(KINDS[k].names).some((n) => fs.existsSync(path.join(MEDIA(), n)));

async function media(req, res, kind) {
  const k = KINDS[kind], dir = MEDIA();
  if (req.method === 'DELETE') {
    for (const n of Object.values(k.names)) fs.rmSync(path.join(dir, n), { force: true });
    return json(res, 200, { ok: true });
  }
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, `.upload-${kind}-${crypto.randomBytes(6).toString('hex')}`);
  let size = 0;
  const limit = new Transform({ transform(c, _e, cb) { size += c.length; cb(size > k.max * 1048576 ? new Error(`File is too large (max ${k.max} MB).`) : null, c); } });
  try {
    if (+req.headers['content-length'] > k.max * 1048576) throw new Error(`File is too large (max ${k.max} MB).`);
    await pipeline(req, limit, fs.createWriteStream(tmp));
    const h = Buffer.alloc(12), fd = fs.openSync(tmp, 'r');
    fs.readSync(fd, h, 0, 12, 0); fs.closeSync(fd);
    const name = k.names[sniff(h)];
    if (!name) throw new Error('That file type is not supported here.');
    for (const n of Object.values(k.names)) fs.rmSync(path.join(dir, n), { force: true });
    fs.renameSync(tmp, path.join(dir, name));
    return json(res, 200, { ok: true });
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    return json(res, 400, { error: e.message });
  }
}

async function image(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > 8 * 1048576) return json(res, 400, { error: 'File is too large (max 8 MB).' }); chunks.push(c); }
  const buf = Buffer.concat(chunks), ext = sniff(buf);
  if (!['jpg', 'png', 'webp'].includes(ext)) return json(res, 400, { error: 'Choose a JPG, PNG or WebP image.' });
  fs.mkdirSync(MEDIA(), { recursive: true });
  const name = `cms-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(MEDIA(), name), buf);
  return json(res, 200, { url: '/media/' + name });
}
const page = (res, f) => send(res, 200, fs.readFileSync(path.join(__dirname, f)));

module.exports = async function gate(req, res) {
  const u = new URL(req.url.replace(/^\/+/, '/'), 'http://x');
  const p = u.pathname;
  if (p === '/media/upload' || p === '/media/upload/') return go(res, '/admin/cms');
  if ((req.method === 'GET' || req.method === 'HEAD') && /^\/vendor\/?$/.test(p)) return go(res, '/login');
  if ((req.method === 'GET' || req.method === 'HEAD') && /^\/(vendor\/)?login\/?$/.test(p)) return page(res, 'login.html');
  if (p === '/_sw/loader.js') return send(res, 200, fs.readFileSync(path.join(__dirname, 'loader.js')), 'text/javascript; charset=utf-8', { 'cache-control': 'public, max-age=300' });
  if (p === '/account') return page(res, 'account.html');
  if ((req.method === 'GET' || req.method === 'HEAD') && p === '/verify-email') return page(res, 'verify.html');
  if ((req.method === 'GET' || req.method === 'HEAD') && (p === '/stores' || p.startsWith('/stores/'))) return go(res, '/vendor' + p + u.search);
  if (p.startsWith('/api/v1/auth/')) { // the API scopes its session cookie to /v1/auth, but browsers see /api/v1/auth
    const wh = res.writeHead.bind(res);
    res.writeHead = (code, headers, ...rest) => {
      if (headers && headers['set-cookie']) headers['set-cookie'] = [].concat(headers['set-cookie']).map((c) => c.replace('Path=/v1/auth', 'Path=/api/v1/auth'));
      return wh(code, headers, ...rest);
    };
    return false;
  }
  if (p !== '/admin' && !p.startsWith('/admin/')) return false;
  if (!process.env.ADMIN_PASSWORD) return send(res, 503, 'Admin is locked: set ADMIN_PASSWORD in .env and restart the app.', 'text/plain');
  if (p === '/admin/login') {
    if (req.method !== 'POST') return send(res, 200, loginPage(''));
    if (Date.now() < lockedUntil) return send(res, 429, loginPage('Too many tries. Wait 5 minutes.'));
    let body = '';
    for await (const c of req) { body += c; if (body.length > 4096) return send(res, 413, ''); }
    const form = new URLSearchParams(body);
    const emailOk = !process.env.ADMIN_EMAIL || same((form.get('email') || '').trim().toLowerCase(), process.env.ADMIN_EMAIL.toLowerCase());
    if (!same(form.get('password') || '', process.env.ADMIN_PASSWORD) || !emailOk) {
      if (++fails >= 8) { fails = 0; lockedUntil = Date.now() + 300000; }
      return send(res, 401, loginPage('Wrong email or password.'));
    }
    fails = 0;
    const exp = Date.now() + DAYS * 864e5;
    return go(res, '/admin/overview', { 'set-cookie': `sw_admin=${exp}.${sign(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${DAYS * 86400}` });
  }
  if (p === '/admin/logout') return go(res, '/admin/login', { 'set-cookie': 'sw_admin=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0' });
  if (!authed(req)) return p.startsWith('/admin/_cms/') && p !== '/admin/_cms/editor' ? json(res, 401, { error: 'Signed out. Refresh and sign in again.' }) : go(res, '/admin/login');
  if (p === '/admin/cms' || p === '/admin/cms/') return go(res, '/admin/pages');
  if (p === '/admin/_cms/editor') return send(res, 200, fs.readFileSync(path.join(__dirname, 'index.html')), 'text/html; charset=utf-8', { 'x-frame-options': 'SAMEORIGIN' });
  if (p === '/admin/_cms/status') return json(res, 200, { video: current('video'), poster: current('poster'), logo: current('logo'), login: current('login') });
  const m = /^\/admin\/_cms\/media\/(video|poster|logo|login)$/.exec(p);
  if (m) return media(req, res, m[1]);
  if (p === '/admin/_cms/image') return image(req, res);
  if (p === '/admin/_cms/platform' || p === '/admin/_cms/platform/test-email') { // site-wide switches, e.g. require email verification
    req.url = '/api/v1/platform-settings' + (p.endsWith('test-email') ? '/test-email' : '');
    req.headers['x-internal-key'] = process.env.INTERNAL_API_KEY || '';
    delete req.headers.cookie;
    return false;
  }
  const pg = /^\/admin\/_cms\/pages\/([a-z0-9-]+)$/.exec(p);
  if (pg) { // hand over to the API with the key added server-side; it never reaches the browser
    req.url = '/api/v1/pages/' + pg[1];
    req.headers['x-internal-key'] = process.env.INTERNAL_API_KEY || '';
    delete req.headers.cookie;
  }
  return false;
};
