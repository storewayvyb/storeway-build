import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@storeway/database';
import type { Prisma } from '@storeway/database';
import { ComponentRegistry, CORE_COMPONENTS, validateDocument } from '@storeway/builder-sdk';
import type { PageDocument } from '@storeway/builder-sdk';

const registry = new ComponentRegistry(CORE_COMPONENTS);
const PAGE_TYPES = ['home', 'product', 'collection', 'cart', 'search', 'blog', 'custom'];
const HANDLE = /^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/;

/** A new page starts with a section holding a heading, a paragraph and a button. */
function starterDocument(): PageDocument {
  const id = () => randomUUID();
  const page = registry.create('page', id);
  const section = registry.create('section', id);
  const heading = registry.create('heading', id);
  const text = registry.create('text', id);
  const button = registry.create('button', id);
  heading.props = { ...heading.props, text: 'Welcome to your store' };
  text.props = { ...text.props, text: 'Drag components onto the page to build your layout.' };
  section.children = [heading, text, button];
  page.children = [section];
  return { schemaVersion: 1, id: id(), root: page };
}

function assertValidDocument(doc: unknown): PageDocument {
  if (!doc || typeof doc !== 'object' || !('root' in doc)) {
    throw new BadRequestException({ message: 'Invalid page document', errors: ['document.root is missing'] });
  }
  const errors = validateDocument(doc as PageDocument, registry);
  if (errors.length) throw new BadRequestException({ message: 'Invalid page document', errors });
  return doc as PageDocument;
}

@Injectable()
export class PagesService {
  // NOTE: every query is scoped by storeId. The identity/tenancy phase must supply storeId from the
  // authenticated tenant instead of the URL.

  list(storeId: string) {
    return prisma.page.findMany({
      where: { storeId },
      select: { id: true, title: true, handle: true, type: true, updatedAt: true, publishedVersionId: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async create(storeId: string, body: { title?: unknown; handle?: unknown; type?: unknown }) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const handle = typeof body.handle === 'string' ? body.handle.trim() : '';
    const type = typeof body.type === 'string' ? body.type : 'custom';
    if (!title || title.length > 120) throw new BadRequestException('title is required (max 120 characters)');
    if (!HANDLE.test(handle) || handle.length > 120) throw new BadRequestException('handle must be lowercase letters, numbers and dashes');
    if (!PAGE_TYPES.includes(type)) throw new BadRequestException(`type must be one of: ${PAGE_TYPES.join(', ')}`);

    const store = await prisma.store.findUnique({ where: { id: storeId } });
    if (!store) throw new NotFoundException('Store not found');
    const exists = await prisma.page.findUnique({ where: { storeId_handle: { storeId, handle } } });
    if (exists) throw new ConflictException('A page with this handle already exists');

    const page = await prisma.page.create({
      data: { storeId, title, handle, type, draft: starterDocument() as unknown as Prisma.InputJsonValue },
    });
    return { id: page.id };
  }

  async get(storeId: string, pageId: string) {
    const page = await prisma.page.findFirst({ where: { id: pageId, storeId } });
    if (!page) throw new NotFoundException();
    return {
      id: page.id,
      title: page.title,
      handle: page.handle,
      type: page.type,
      document: page.draft,
      updatedAt: page.updatedAt.toISOString(),
      publishedVersionId: page.publishedVersionId,
    };
  }

  /**
   * Saves the draft. When baseUpdatedAt is sent, the write only succeeds if nobody else saved in
   * between (optimistic concurrency), otherwise the editor gets a 409 instead of overwriting.
   */
  async saveDraft(storeId: string, pageId: string, body: { document?: unknown; baseUpdatedAt?: unknown }) {
    const doc = assertValidDocument(body.document);
    const draft = doc as unknown as Prisma.InputJsonValue;

    if (typeof body.baseUpdatedAt === 'string') {
      const base = new Date(body.baseUpdatedAt);
      if (Number.isNaN(base.getTime())) throw new BadRequestException('baseUpdatedAt is not a valid date');
      const res = await prisma.page.updateMany({ where: { id: pageId, storeId, updatedAt: base }, data: { draft } });
      if (res.count === 0) {
        const still = await prisma.page.findFirst({ where: { id: pageId, storeId }, select: { id: true } });
        if (!still) throw new NotFoundException();
        throw new ConflictException('The page was changed somewhere else');
      }
    } else {
      const res = await prisma.page.updateMany({ where: { id: pageId, storeId }, data: { draft } });
      if (res.count === 0) throw new NotFoundException();
    }
    const page = await prisma.page.findFirst({ where: { id: pageId, storeId }, select: { updatedAt: true } });
    return { updatedAt: page!.updatedAt.toISOString() };
  }

  /**
   * Validates the draft, stores it as an immutable PageVersion and switches the live pointer,
   * all in one transaction. The draft is never served to customers.
   */
  async publish(storeId: string, pageId: string, userId?: string) {
    // Always scope by storeId: a page id from another store must not match.
    const page = await prisma.page.findFirst({ where: { id: pageId, storeId } });
    if (!page) throw new NotFoundException();
    const doc = assertValidDocument(page.draft);

    return prisma.$transaction(async (tx) => {
      const last = await tx.pageVersion.findFirst({ where: { pageId }, orderBy: { number: 'desc' } });
      const version = await tx.pageVersion.create({
        data: {
          pageId,
          number: (last?.number ?? 0) + 1,
          document: doc as unknown as Prisma.InputJsonValue,
          createdById: userId,
        },
      });
      await tx.page.update({ where: { id: pageId }, data: { publishedVersionId: version.id } });
      return { versionId: version.id, number: version.number };
    });
  }
}
