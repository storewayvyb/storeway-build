import { createReadStream } from 'node:fs';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { createHash, timingSafeEqual } from 'node:crypto';
import { Readable } from 'node:stream';
import type { NextRequest } from 'next/server';
import { EXTS, MAX_BYTES, MEDIA_DIR, MIME, fileFor, findMedia, type Kind } from '@/lib/hero-media';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => Response.json(body, { status });

/** Streams the hero video (or poster) with HTTP Range support so iOS/Safari can play and seek. */
export async function GET(req: NextRequest) {
  const kind: Kind = req.nextUrl.searchParams.has('poster') ? 'poster' : 'video';
  const m = await findMedia(kind);
  if (!m) return new Response('Not found', { status: 404 });

  let start = 0, end = m.size - 1, status = 200;
  const headers: Record<string, string> = {
    'Content-Type': MIME[m.ext], 'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=300', 'Last-Modified': new Date(m.mtime).toUTCString(),
  };
  const r = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') ?? '');
  if (r) {
    if (r[1] === '' && r[2] !== '') start = Math.max(0, m.size - Number(r[2]));
    else { start = r[1] ? Number(r[1]) : 0; if (r[2]) end = Math.min(Number(r[2]), m.size - 1); }
    if (start > end || start >= m.size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${m.size}` } });
    status = 206; headers['Content-Range'] = `bytes ${start}-${end}/${m.size}`;
  }
  headers['Content-Length'] = String(end - start + 1);
  const body = Readable.toWeb(createReadStream(m.file, { start, end })) as unknown as ReadableStream;
  return new Response(body, { status, headers });
}

function unauthorized(req: NextRequest) {
  const token = process.env.HERO_UPLOAD_TOKEN;
  if (!token) return json({ error: 'Uploads are disabled. Set HERO_UPLOAD_TOKEN on the server.' }, 503);
  const given = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const a = createHash('sha256').update(given).digest(), b = createHash('sha256').update(token).digest();
  return timingSafeEqual(a, b) ? null : json({ error: 'Wrong upload token.' }, 401);
}

/** Identify the real file type from its first bytes, never from the file name. */
function sniff(kind: Kind, h: Uint8Array): string | null {
  const s = (a: number, b: number) => String.fromCharCode(...h.slice(a, b));
  if (kind === 'video') {
    if (s(4, 8) === 'ftyp') return 'mp4';
    if (h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3) return 'webm';
  } else {
    if (h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return 'jpg';
    if (h[0] === 0x89 && s(1, 4) === 'PNG') return 'png';
    if (s(0, 4) === 'RIFF' && s(8, 12) === 'WEBP') return 'webp';
  }
  return null;
}

async function save(kind: Kind, file: File) {
  if (file.size > MAX_BYTES[kind]) return `${kind} is too large (max ${MAX_BYTES[kind] / 1048576} MB).`;
  const buf = Buffer.from(await file.arrayBuffer());
  const ext = sniff(kind, buf.subarray(0, 12));
  if (!ext) return `That ${kind} format is not supported (${EXTS[kind].join(', ')}).`;
  await mkdir(MEDIA_DIR, { recursive: true });
  const tmp = fileFor(kind, `${ext}.tmp`);
  await writeFile(tmp, buf);
  await Promise.all(EXTS[kind].map((e) => rm(fileFor(kind, e), { force: true })));
  await rename(tmp, fileFor(kind, ext));
  return null;
}

export async function POST(req: NextRequest) {
  const denied = unauthorized(req); if (denied) return denied;
  const fd = await req.formData();
  const done: string[] = [];
  for (const kind of ['video', 'poster'] as Kind[]) {
    const f = fd.get(kind);
    if (f instanceof File && f.size > 0) {
      const err = await save(kind, f);
      if (err) return json({ error: err }, 400);
      done.push(kind);
    }
  }
  return done.length ? json({ ok: true, saved: done }) : json({ error: 'Choose a video or a poster image.' }, 400);
}

export async function DELETE(req: NextRequest) {
  const denied = unauthorized(req); if (denied) return denied;
  await Promise.all((['video', 'poster'] as Kind[]).flatMap((k) => EXTS[k].map((e) => rm(fileFor(k, e), { force: true }))));
  return json({ ok: true });
}
