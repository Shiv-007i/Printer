import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll } from 'vitest';

// Runs before each test file's imports: point every module at the test database.
const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;

afterAll(async () => {
  const [{ prisma }, { sessionPool }] = await Promise.all([
    import('../src/lib/prisma.js'),
    import('../src/middleware/session.js'),
  ]);
  await Promise.all([prisma.$disconnect(), sessionPool.end()]);
});
