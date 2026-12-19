const fromEnv = typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_API_URL : undefined;

let base = fromEnv ?? 'http://localhost:4000/v1';

/** Initial API address (kept for code that imported the constant). */
export const API_URL = base;

export const getApiUrl = () => base;

/** Optional: point the client somewhere else at runtime. */
export function configureApi(baseUrl: string) {
  base = baseUrl.replace(/\/+$/, '');
}
