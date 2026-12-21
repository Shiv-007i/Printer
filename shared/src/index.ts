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
  queueLength: z.number().int(),
  printer: z
    .object({
      model: z.string(),
      isPaused: z.boolean(),
      bwPpm: z.number().int(),
      colourSupported: z.boolean(),
      duplexSupported: z.boolean(),
      paperRemainingSheets: z.number().int(),
      paperCapacitySheets: z.number().int(),
    })
    .nullable(),
});
export type ShopStatus = z.infer<typeof shopStatusSchema>;
