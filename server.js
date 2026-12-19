'use strict';
/**
 * Storeway single-subdomain gateway for shared hosting (DirectAdmin / Passenger Node.js app).
 * Startup file: server.js (this file), application root: the repo folder.
 *
 *   /            web                /store       storefront
 *   /vendor      vendor dashboard   /developers  developer portal
 *   /admin       admin dashboard    /docs        documentation
 *   /courier     courier portal     /builder     store builder
 *   /api/...     API (the "/api" prefix is removed, so /api/v1/health reaches the API as /v1/health)
 *
 * Each app runs as a child process on 127.0.0.1. Only the API starts at boot; the others start on
 * their first request and stop after IDLE_MINUTES without traffic, which keeps memory low.
 *
 * Optional env: ENABLED_APPS (comma list, default all), EAGER_APPS (default "api"),
 * IDLE_MINUTES (default 10), INTERNAL_PORT_BASE (default 43100).
 */
const http = require('node:http');
const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = __dirname;

// Minimal .env loader. Variables set in the hosting panel win. PORT belongs to the host, so it is skipped.
try {
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || m[1] === 'PORT' || m[1] === 'API_PORT' || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch {}

// Order matters: the first matching prefix wins, "/" (web) is the catch-all and must stay last.
const APPS = [
  { name: 'api', prefix: '/api', strip: true },
  { name: 'vendor', prefix: '/vendor', next: true },
  { name: 'admin', prefix: '/admin', next: true },
  { name: 'courier', prefix: '/courier', next: true },
  { name: 'builder', prefix: '/builder', next: true },
  { name: 'storefront', prefix: '/store', next: true },
  { name: 'developer-portal', prefix: '/developers', next: true },
  { name: 'docs', prefix: '/docs', next: true },
  { name: 'web', prefix: '/', next: true },
];

const list = (v) => v.split(',').map((s) => s.trim()).filter(Boolean);
const ENABLED = process.env.ENABLED_APPS ? new Set(list(process.env.ENABLED_APPS)) : null;
const EAGER = new Set(list(process.env.EAGER_APPS || 'api'));
const IDLE_MS = Math.max(1, Number(process.env.IDLE_MINUTES || 10)) * 60000;
let portCursor = Number(process.env.INTERNAL_PORT_BASE || 43100);
const usedPorts = new Set();
const running = new Map();

function match(url) {
  const p = url.split('?')[0];
  for (const a of APPS) {
    if (ENABLED && !ENABLED.has(a.name)) continue;
    if (a.prefix === '/' || p === a.prefix || p.startsWith(a.prefix + '/')) return a;
  }
  return null;
}

function portFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.once('listening', () => s.close(() => resolve(true)));
    s.listen(port, '127.0.0.1');
  });
}

// Ports are shared by every account on the server, so probe before using one.
async function pickPort() {
  for (let i = 0; i < 500; i++) {
    const p = portCursor++;
    if (!usedPorts.has(p) && (await portFree(p))) {
      usedPorts.add(p);
      return p;
    }
  }
  throw new Error('no free internal port');
}

function waitReady(port, proc, timeoutMs = 45000) {
  const t0 = Date.now();
  return new Promise((resolve, reject) => {
    (function attempt() {
      if (proc.exitCode !== null) return reject(new Error('process exited during startup'));
      const s = net.connect(port, '127.0.0.1');
      s.once('connect', () => { s.destroy(); resolve(); });
      s.once('error', () => {
        s.destroy();
        if (Date.now() - t0 > timeoutMs) reject(new Error('startup timeout'));
        else setTimeout(attempt, 300);
      });
    })();
  });
}

function touch(app, st) {
  if (EAGER.has(app.name)) return;
  clearTimeout(st.timer);
  st.timer = setTimeout(() => st.proc && st.proc.kill('SIGTERM'), IDLE_MS);
  st.timer.unref();
}

function ensure(app) {
  let st = running.get(app.name);
  if (st) return st.ready.then(() => st);
  st = { port: 0, proc: null, timer: null, ready: null };
  running.set(app.name, st);
  st.ready = (async () => {
    const file = app.next
      ? path.join(ROOT, 'apps', app.name, '.next', 'standalone', 'apps', app.name, 'server.js')
      : path.join(ROOT, 'apps', app.name, 'dist', 'main.js');
    if (!fs.existsSync(file)) throw new Error('not built: ' + path.relative(ROOT, file));
    st.port = await pickPort();
    const env = { ...process.env, NODE_ENV: 'production', PORT: String(st.port), HOST: '127.0.0.1', HOSTNAME: '127.0.0.1' };
    st.proc = spawn(process.execPath, [file], { cwd: app.next ? path.dirname(file) : ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
    const log = (d) => process.stderr.write(`[${app.name}] ${d}`);
    st.proc.stdout.on('data', log);
    st.proc.stderr.on('data', log);
    st.proc.on('exit', (code) => {
      clearTimeout(st.timer);
      if (running.get(app.name) === st) running.delete(app.name);
      usedPorts.delete(st.port);
      console.error(`[gateway] ${app.name} stopped (exit ${code})`);
    });
    await waitReady(st.port, st.proc);
  })();
  st.ready.catch(() => {
    if (st.proc) st.proc.kill('SIGTERM');
    if (running.get(app.name) === st) running.delete(app.name);
    usedPorts.delete(st.port);
  });
  return st.ready.then(() => st);
}

function proxy(req, res, app, st) {
  touch(app, st);
  let target = req.url;
  if (app.strip) {
    target = req.url.slice(app.prefix.length);
    if (!target.startsWith('/')) target = '/' + target;
  }
  const headers = { ...req.headers };
  headers['x-forwarded-host'] = req.headers.host || '';
  headers['x-forwarded-proto'] = req.headers['x-forwarded-proto'] || 'https';
  headers['x-forwarded-for'] = [req.headers['x-forwarded-for'], req.socket.remoteAddress].filter(Boolean).join(', ');
  const upstream = http.request({ host: '127.0.0.1', port: st.port, method: req.method, path: target, headers }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' });
    res.end('Bad gateway');
  });
  req.pipe(upstream);
}

const MIME = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.svg': 'image/svg+xml' };
const MEDIA_DIR = process.env.MEDIA_DIR || path.join(ROOT, 'media');
process.env.MEDIA_DIR = MEDIA_DIR; // the hero upload page stores its files in the same persistent folder
// Files you drop into the "media" folder (logo.png, videos, photos) are served at /media/... and survive deployments.
function serveMedia(req, res) {
  let file = '';
  try { file = path.join(MEDIA_DIR, decodeURIComponent(req.url.split('?')[0].slice(7))); } catch {}
  const type = MIME[path.extname(file).toLowerCase()];
  if (!type || !file.startsWith(MEDIA_DIR + path.sep)) return false;
  let st;
  try { st = fs.statSync(file); } catch { return false; }
  if (!st.isFile()) return false;
  const h = { 'content-type': type, 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=3600' };
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) {
    const a = m[1] ? +m[1] : Math.max(0, st.size - +m[2]);
    const b = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
    if (a > b || a >= st.size) { res.writeHead(416, { 'content-range': 'bytes */' + st.size }); res.end(); return true; }
    res.writeHead(206, { ...h, 'content-range': `bytes ${a}-${b}/${st.size}`, 'content-length': b - a + 1 });
    fs.createReadStream(file, { start: a, end: b }).pipe(res);
    return true;
  }
  res.writeHead(200, { ...h, 'content-length': st.size });
  fs.createReadStream(file).pipe(res);
  return true;
}

const server = http.createServer(async (req, res) => {
  if (await require("./admin-cms/gate.js")(req, res)) return;
  if (req.url.startsWith('/media/') && serveMedia(req, res)) return; // real files first; /media/hero and /media/upload go to the web app
  if (req.url === '/_gateway/health') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    return res.end('ok');
  }
  const app = match(req.url);
  if (!app) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    return res.end('Not found');
  }
  try {
    proxy(req, res, app, await ensure(app));
  } catch (err) {
    console.error(`[gateway] ${app.name} unavailable: ${err.message}`);
    res.writeHead(503, { 'content-type': 'text/plain', 'retry-after': '5' });
    res.end('Service temporarily unavailable');
  }
});

for (const name of EAGER) {
  const app = APPS.find((a) => a.name === name);
  if (app && (!ENABLED || ENABLED.has(name))) {
    ensure(app).catch((e) => console.error(`[gateway] could not start ${name}: ${e.message}`));
  }
}

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    for (const st of running.values()) if (st.proc) st.proc.kill('SIGTERM');
    process.exit(0);
  });
}

server.listen(process.env.PORT || 3000);
