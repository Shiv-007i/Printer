import { existsSync } from 'node:fs';
import { defineConfig, env } from 'prisma/config';

// Same root .env as the server. Hosts that set real env vars have no file.
if (existsSync('../.env')) process.loadEnvFile('../.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: { url: env('DATABASE_URL') },
});
