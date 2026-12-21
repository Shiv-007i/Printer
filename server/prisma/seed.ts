import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma.js';
import {
  buildDirectory,
  DEMO_OPERATOR_PASSWORD,
  DEMO_STUDENT_PASSWORD,
  PRICING_V1,
  SHOP_OPERATORS,
  SHOP_PRINTERS,
} from './seed-data.js';

/** Safe to run repeatedly: existing rows are updated, never duplicated. */
async function main() {
  const students = buildDirectory();

  for (const s of students) {
    const entry = { name: s.name, email: s.email, department: s.department };
    await prisma.collegeDirectory.upsert({
      where: { rollNumber: s.rollNumber },
      create: { rollNumber: s.rollNumber, ...entry },
      update: entry,
    });
  }

  let created = 0;
  for (const s of students.filter((s) => s.hasAccount)) {
    const exists = await prisma.user.findUnique({ where: { rollNumber: s.rollNumber } });
    if (exists) continue;
    await prisma.user.create({
      data: {
        name: s.name,
        email: s.email,
        rollNumber: s.rollNumber,
        role: 'STUDENT',
        passwordHash: await bcrypt.hash(DEMO_STUDENT_PASSWORD, 10),
      },
    });
    created++;
  }

  for (const o of SHOP_OPERATORS) {
    const exists = await prisma.user.findUnique({ where: { email: o.email } });
    if (exists) continue;
    await prisma.user.create({
      data: { ...o, role: 'OPERATOR', passwordHash: await bcrypt.hash(DEMO_OPERATOR_PASSWORD, 10) },
    });
  }

  for (const p of SHOP_PRINTERS) {
    // Re-running the seed also refills the trays.
    await prisma.printer.upsert({
      where: { code: p.code },
      create: p,
      update: { ...p, reloadingUntil: null, paperOutAt: null },
    });
  }

  await prisma.pricingConfig.upsert({
    where: { version: PRICING_V1.version },
    create: PRICING_V1,
    update: PRICING_V1,
  });

  await prisma.shopSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });

  const withoutAccount = students.filter((s) => !s.hasAccount).map((s) => s.rollNumber);
  console.log(`College directory: ${students.length} students`);
  console.log(`Student accounts: ${created} created (password: ${DEMO_STUDENT_PASSWORD})`);
  console.log(`Free for live sign-up: ${withoutAccount.join(', ')}`);
  console.log(
    `Operator accounts: ${SHOP_OPERATORS.map((o) => o.email).join(', ')} (password: ${DEMO_OPERATOR_PASSWORD})`,
  );
  console.log(`Printers: ${SHOP_PRINTERS.map((p) => `${p.name} ${p.model}`).join(', ')}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
