import { z } from 'zod';

/** Every failed API response has this shape (README §13). */
export const apiErrorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

export const healthSchema = z.object({ status: z.literal('ok') });
export type Health = z.infer<typeof healthSchema>;

// ---- Auth ----

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Enter your college email address.' }));

export const PASSWORD_MIN = 8;

export const signupSchema = z.object({
  rollNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^\d{2}[A-Z]{2}\d{3}$/, { error: 'Enter your roll number, like 22CS014.' }),
  email,
  password: z
    .string()
    .min(PASSWORD_MIN, { error: `Use at least ${PASSWORD_MIN} characters for your password.` })
    .max(128, { error: 'Use at most 128 characters for your password.' }),
});
export type SignupInput = z.input<typeof signupSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, { error: 'Enter your password.' }).max(128),
});
export type LoginInput = z.input<typeof loginSchema>;

export const roleSchema = z.enum(['STUDENT', 'OPERATOR']);

export const publicUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  rollNumber: z.string().nullable(),
  role: roleSchema,
});
export type PublicUser = z.infer<typeof publicUserSchema>;

export const meResponseSchema = z.object({ user: publicUserSchema.nullable() });
export type MeResponse = z.infer<typeof meResponseSchema>;

// ---- Shop ----

export const shopStatusSchema = z.object({
  isOpen: z.boolean(),
  closedMessage: z.string().nullable(),
  /** Jobs waiting or printing, across all printers. */
  queueLength: z.number().int(),
  /** Virtual printers run this many times faster than real life. */
  demoSpeed: z.number().int(),
  printers: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      model: z.string(),
      isPaused: z.boolean(),
      isPrinting: z.boolean(),
      /** Seconds until the tray is refilled, while reloading paper. */
      reloadSecondsLeft: z.number().nullable(),
      bwPpm: z.number().int(),
      colourSupported: z.boolean(),
      duplexSupported: z.boolean(),
      paperRemainingSheets: z.number().int(),
      paperCapacitySheets: z.number().int(),
    }),
  ),
  limits: z.object({
    maxUploadMb: z.number().int(),
    maxPdfPages: z.number().int(),
    maxCopies: z.number().int(),
  }),
});
export type ShopStatus = z.infer<typeof shopStatusSchema>;

// ---- Printing ----

export * from './print.js';
export * from './orders.js';
export * from './operator.js';

export const colourModeSchema = z.enum(['BW', 'COLOUR']);
export const sidesSchema = z.enum(['SINGLE', 'DOUBLE']);

export const pricingSchema = z.object({
  version: z.number().int(),
  basis: z.enum(['PER_SIDE', 'PER_SHEET']),
  bwRatePaise: z.number().int(),
  colourRatePaise: z.number().int(),
  minimumChargePaise: z.number().int(),
});
export type Pricing = z.infer<typeof pricingSchema>;

export const uploadSchema = z.object({
  id: z.string(),
  originalFilename: z.string(),
  sizeBytes: z.number().int(),
  pageCount: z.number().int(),
  status: z.enum(['STAGED', 'USED', 'EXPIRED', 'DELETED']),
  expiresAt: z.string(),
});
export type Upload = z.infer<typeof uploadSchema>;

export const uploadResponseSchema = z.object({ upload: uploadSchema });
