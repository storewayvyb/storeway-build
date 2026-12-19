import { createHash, randomBytes } from 'node:crypto';

export const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60;

/** Opaque random token. Only its hash is stored, so a database leak cannot be replayed. */
export const generateRefreshToken = () => randomBytes(32).toString('base64url');
export const hashRefreshToken = (token: string) => createHash('sha256').update(token).digest('hex');
