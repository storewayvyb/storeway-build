/** @type {import('next').NextConfig} */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = path.dirname(fileURLToPath(import.meta.url));
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  // Linting runs as its own step (npm run lint), not during the production build.
  eslint: { ignoreDuringBuilds: true },
  // Set at build time when several apps share one hostname (e.g. /vendor); empty means served from the root.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  // Trace workspace packages from the monorepo root for self-contained deployments.
  outputFileTracingRoot: path.join(appDir, '../..'),
  transpilePackages: ['@storeway/utilities', '@storeway/renderer', '@storeway/builder-sdk', '@storeway/ui', '@storeway/design-tokens', '@storeway/api-client'],
};

export default nextConfig;
