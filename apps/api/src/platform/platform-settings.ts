import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export interface PlatformSettings { requireEmailVerification: boolean }

const file = () => process.env.PLATFORM_SETTINGS_FILE ?? join(process.cwd(), 'data', 'platform-settings.json');
let cached: { at: number; value: PlatformSettings } | null = null;

/** Read on every sign-in check, so it is cached for a few seconds. */
export function readPlatformSettings(): PlatformSettings {
  if (cached && Date.now() - cached.at < 5000) return cached.value;
  let value: PlatformSettings = { requireEmailVerification: false };
  try {
    const j = JSON.parse(readFileSync(file(), 'utf8')) as Partial<PlatformSettings>;
    value = { requireEmailVerification: j.requireEmailVerification === true };
  } catch { /* no file yet: defaults */ }
  cached = { at: Date.now(), value };
  return value;
}

export function writePlatformSettings(value: PlatformSettings): PlatformSettings {
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(file(), JSON.stringify(value));
  cached = null;
  return value;
}
