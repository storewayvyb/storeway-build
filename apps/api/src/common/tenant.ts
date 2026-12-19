import { NotFoundException } from '@nestjs/common';
import { prisma } from '@storeway/database';

/** The public storefront identifies a store by its subdomain. Never by an id the visitor could guess. */
export async function storeByTenant(tenant: string) {
  const store = await prisma.store.findUnique({ where: { subdomain: tenant.toLowerCase() } });
  if (!store) throw new NotFoundException();
  return store;
}
