'use strict';
// Adds email verification to an existing database. Safe to run again: it only adds what is missing.
// Existing accounts are marked verified, so turning the setting on never locks anyone out.
//   node tools/deploy/migrate-email-verification.js
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../..');
const ENV = path.join(ROOT, '.env');
if (!process.env.DATABASE_URL && fs.existsSync(ENV)) {
  const m = fs.readFileSync(ENV, 'utf8').match(/^\s*DATABASE_URL\s*=\s*(.*?)\s*$/m);
  if (m) process.env.DATABASE_URL = m[1].replace(/^(['"])(.*)\1$/, '$2');
}
if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is missing from .env'); process.exit(1); }
const { PrismaClient } = require(require.resolve('@prisma/client', { paths: [path.join(ROOT, 'packages/database'), ROOT] }));
const db = new PrismaClient();
const one = async (sql) => Number((await db.$queryRawUnsafe(sql))[0].c);
(async () => {
  const hasCol = await one("SELECT COUNT(*) c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='User' AND COLUMN_NAME='emailVerifiedAt'");
  if (!hasCol) {
    await db.$executeRawUnsafe('ALTER TABLE `User` ADD COLUMN `emailVerifiedAt` DATETIME(3) NULL');
    const n = await db.$executeRawUnsafe('UPDATE `User` SET `emailVerifiedAt` = NOW(3) WHERE `emailVerifiedAt` IS NULL');
    console.log(`  added User.emailVerifiedAt, marked ${n} existing account(s) as verified`);
  }
  const hasTable = await one("SELECT COUNT(*) c FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='EmailVerification'");
  if (!hasTable) {
    const coll = (await db.$queryRawUnsafe("SELECT TABLE_COLLATION c FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='User'"))[0].c || 'utf8mb4_unicode_ci';
    await db.$executeRawUnsafe('CREATE TABLE `EmailVerification` (`id` VARCHAR(191) NOT NULL, `userId` VARCHAR(191) NOT NULL, `tokenHash` VARCHAR(191) NOT NULL, `expiresAt` DATETIME(3) NOT NULL, `usedAt` DATETIME(3) NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), UNIQUE INDEX `EmailVerification_tokenHash_key`(`tokenHash`), INDEX `EmailVerification_userId_idx`(`userId`), PRIMARY KEY (`id`)) DEFAULT CHARACTER SET utf8mb4 COLLATE ' + coll.replace(/[^a-z0-9_]/gi, ''));
    try {
      await db.$executeRawUnsafe('ALTER TABLE `EmailVerification` ADD CONSTRAINT `EmailVerification_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE');
    } catch (e) { console.log('  (foreign key skipped: ' + e.message.split('\n').pop() + ')'); }
    console.log('  created table EmailVerification');
  }
  console.log('Email verification database changes are in place.');
})().catch((e) => { console.error('Migration failed:', e.message); process.exitCode = 1; }).finally(() => db.$disconnect());
