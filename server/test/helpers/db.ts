import bcrypt from 'bcryptjs';
import { prisma } from '../../src/lib/prisma.js';
import { PRICING_V1, SHOP_PRINTERS } from '../../prisma/seed-data.js';

/** Empties every table and restarts the sequences. */
export async function resetDb() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
  await prisma.$executeRawUnsafe(
    'ALTER SEQUENCE queue_seq RESTART; ALTER SEQUENCE job_ref_seq RESTART',
  );
}

export const PASSWORD = 'correct-horse-9';

/** A small college: two students with accounts and one who can still sign up. */
export async function seedBasics() {
  await prisma.collegeDirectory.createMany({
    data: [
      {
        rollNumber: '22CS001',
        name: 'Aarav Sharma',
        email: '22cs001@xyzcollege.edu.in',
        department: 'CSE',
      },
      {
        rollNumber: '22CS002',
        name: 'Ananya Verma',
        email: '22cs002@xyzcollege.edu.in',
        department: 'CSE',
      },
      {
        rollNumber: '22CS003',
        name: 'Vihaan Iyer',
        email: '22cs003@xyzcollege.edu.in',
        department: 'CSE',
      },
    ],
  });
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  await prisma.user.createMany({
    data: [
      {
        name: 'Aarav Sharma',
        email: '22cs001@xyzcollege.edu.in',
        rollNumber: '22CS001',
        passwordHash,
      },
      {
        name: 'Ananya Verma',
        email: '22cs002@xyzcollege.edu.in',
        rollNumber: '22CS002',
        passwordHash,
      },
      {
        name: 'Ramesh Kumar',
        email: 'operator1@xyzcollege.edu.in',
        role: 'OPERATOR',
        passwordHash,
      },
    ],
  });
  await prisma.printer.createMany({ data: [...SHOP_PRINTERS] });
  await prisma.shopSettings.create({ data: { id: 1 } });
  await prisma.pricingConfig.create({ data: PRICING_V1 });
}
