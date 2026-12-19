import path from 'node:path';
import { stat } from 'node:fs/promises';

/** Keep uploads OUTSIDE the repo (set MEDIA_DIR) so redeploys don't wipe them. */
export const MEDIA_DIR = process.env.MEDIA_DIR || path.join(process.cwd(), '.media');
export type Kind = 'video' | 'poster';
export const MAX_BYTES: Record<Kind, number> = { video: 40 * 1048576, poster: 5 * 1048576 };
export const EXTS: Record<Kind, string[]> = { video: ['mp4', 'webm'], poster: ['jpg', 'webp', 'png'] };
export const MIME: Record<string, string> = { mp4: 'video/mp4', webm: 'video/webm', jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' };
export const fileFor = (kind: Kind, ext: string) => path.join(MEDIA_DIR, `hero-${kind}.${ext}`);

export async function findMedia(kind: Kind) {
  for (const ext of EXTS[kind]) {
    try {
      const s = await stat(fileFor(kind, ext));
      return { file: fileFor(kind, ext), ext, size: s.size, mtime: s.mtimeMs };
    } catch { /* try next */ }
  }
  return null;
}

export async function getHeroMedia() {
  const [v, p] = await Promise.all([findMedia('video'), findMedia('poster')]);
  return {
    video: v ? `/media/hero?v=${Math.round(v.mtime)}` : undefined,
    poster: p ? `/media/hero?poster=1&v=${Math.round(p.mtime)}` : undefined,
  };
}
