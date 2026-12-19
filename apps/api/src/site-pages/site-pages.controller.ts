/* eslint-disable @typescript-eslint/no-explicit-any */
import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Headers, NotFoundException, Param, Put } from '@nestjs/common';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DEFAULTS } from './site-pages.defaults';

const FILE = process.env.PAGES_FILE ?? join(process.cwd(), 'data', 'pages.json');
const load = (): Record<string, any> => { try { return JSON.parse(readFileSync(FILE, 'utf8')); } catch { return {}; } };
const save = (v: Record<string, any>) => { mkdirSync(dirname(FILE), { recursive: true }); writeFileSync(FILE, JSON.stringify(v)); };
const auth = (key?: string) => { if (!process.env.INTERNAL_API_KEY || key !== process.env.INTERNAL_API_KEY) throw new ForbiddenException(); };

@Controller('pages')
export class SitePagesController {
  @Get(':slug')
  get(@Param('slug') slug: string) {
    const page = load()[slug] ?? DEFAULTS[slug];
    if (!page) throw new NotFoundException();
    return page;
  }

  @Put(':slug')
  put(@Headers('x-internal-key') key: string | undefined, @Param('slug') slug: string, @Body() body: { sections?: unknown }) {
    auth(key);
    if (!DEFAULTS[slug]) throw new NotFoundException();
    if (!Array.isArray(body?.sections)) throw new BadRequestException('sections must be a list');
    const all = load();
    all[slug] = { sections: body.sections };
    save(all);
    return all[slug];
  }

  @Delete(':slug')
  reset(@Headers('x-internal-key') key: string | undefined, @Param('slug') slug: string) {
    auth(key);
    const all = load();
    delete all[slug];
    save(all);
    return DEFAULTS[slug] ?? {};
  }
}
