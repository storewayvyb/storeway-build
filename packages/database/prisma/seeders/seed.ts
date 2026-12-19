import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.store.upsert({
    where: { subdomain: 'demo' },
    update: {},
    create: { name: 'Demo Store', subdomain: 'demo' },
  });
}

main().finally(() => prisma.$disconnect());
