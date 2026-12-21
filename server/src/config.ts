import './load-env.js';
import { z } from 'zod';

const positiveInt = z.coerce.number().int().positive();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: positiveInt.default(5000),
    APP_BASE_URL: z.url(),
    API_BASE_URL: z.url(),

    DATABASE_URL: z.string().min(1),
    SESSION_SECRET: z.string().min(16),
    /** Secure cookies need HTTPS. Set false to run the production build over plain http on a LAN. */
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),

    UPLOAD_DIR: z.string().min(1).default('./storage'),
    MAX_UPLOAD_MB: positiveInt.default(25),
    MAX_PDF_PAGES: positiveInt.default(300),
    MAX_COPIES: positiveInt.default(50),
    STAGED_FILE_TTL_MINUTES: positiveInt.default(60),
    QUOTE_TTL_MINUTES: positiveInt.default(15),
    PAYMENT_PENDING_TIMEOUT_MINUTES: positiveInt.default(30),
    COMPLETED_FILE_RETENTION_HOURS: positiveInt.default(24),
    ETA_BUFFER_PERCENT: z.coerce.number().int().min(0).max(90).default(25),

    PAYMENT_PROVIDER: z.enum(['mock']).default('mock'),
    MOCK_WEBHOOK_SECRET: z.string().min(1),
  })
  .superRefine((env, ctx) => {
    // The values in .env.example are public, so they must never protect a deployed app.
    if (env.NODE_ENV !== 'production') return;
    for (const key of ['SESSION_SECRET', 'MOCK_WEBHOOK_SECRET'] as const) {
      if (env[key].startsWith('replace-')) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'still has its placeholder value' });
      }
    }
  });

export type Config = z.infer<typeof envSchema>;

export function parseConfig(env: NodeJS.ProcessEnv): Config {
  const result = envSchema.safeParse(env);
  if (result.success) return result.data;
  // Name the variables but never print their values.
  const problems = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
  throw new Error(
    `Invalid environment. Copy .env.example to .env and check:\n${problems.join('\n')}`,
  );
}

/** Parsed once at startup; importing this module fails fast on a bad environment. */
export const config: Config = parseConfig(process.env);
