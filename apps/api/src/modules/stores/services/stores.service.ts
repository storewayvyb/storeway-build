import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma } from '@storeway/database';
import { validateSubdomain } from '../validators/subdomain';

@Injectable()
export class StoresService {
  /** Creates the store and makes the caller its owner in one transaction. */
  async create(userId: string, body: { name?: unknown; subdomain?: unknown }) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (name.length < 2 || name.length > 80) throw new BadRequestException('name must be 2 to 80 characters');
    const problem = validateSubdomain(body.subdomain);
    if (problem) throw new BadRequestException(problem);
    const subdomain = (body.subdomain as string).trim().toLowerCase();

    try {
      return await prisma.$transaction(async (tx) => {
        const store = await tx.store.create({ data: { name, subdomain } });
        await tx.storeMember.create({ data: { storeId: store.id, userId, role: 'owner' } });
        return { id: store.id, name: store.name, subdomain: store.subdomain, currency: store.currency, role: 'owner' };
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException('This subdomain is already taken');
      throw e;
    }
  }

  async getCheckoutSettings(storeId: string) {
    const s = await prisma.store.findUnique({
      where: { id: storeId },
      select: { currency: true, shippingFlatMinor: true, freeShippingOverMinor: true, codEnabled: true },
    });
    if (!s) throw new NotFoundException();
    return s;
  }

  async updateCheckoutSettings(storeId: string, patch: { shippingFlatMinor?: number; freeShippingOverMinor?: number | null; codEnabled?: boolean }) {
    await prisma.store.update({ where: { id: storeId }, data: patch });
    return this.getCheckoutSettings(storeId);
  }

  async listMine(userId: string) {
    const rows = await prisma.storeMember.findMany({
      where: { userId },
      include: { store: true },
      orderBy: { store: { createdAt: 'asc' } },
    });
    return rows.map((m) => ({ id: m.store.id, name: m.store.name, subdomain: m.store.subdomain, currency: m.store.currency, role: m.role }));
  }
}
