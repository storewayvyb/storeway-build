import { Body, Controller, ForbiddenException, Get, Headers, Put } from '@nestjs/common';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const FILE = process.env.SITE_SETTINGS_FILE ?? join(process.cwd(), 'data', 'site-settings.json');
const MODES = ['light', 'dark', 'system'];

@Controller('site-settings')
export class SiteSettingsController {
  @Get()
  get() {
    try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return { theme: 'system', lock: false }; }
  }

  @Put()
  put(@Headers('x-internal-key') key: string | undefined, @Body() body: { theme?: string; lock?: boolean }) {
    if (!process.env.INTERNAL_API_KEY || key !== process.env.INTERNAL_API_KEY) throw new ForbiddenException();
    const v = { theme: MODES.includes(body?.theme ?? '') ? body.theme : 'system', lock: !!body?.lock };
    mkdirSync(dirname(FILE), { recursive: true });
    writeFileSync(FILE, JSON.stringify(v));
    return v;
  }
}
