import { z } from 'zod';
import { MAX_ORDER_FILES } from './print.js';

// ---- Placing an order ----

/** The basket as the student set it up. The server re-checks every value. */
export const createQuoteSchema = z.object({
  items: z
    .array(
      z.object({
        uploadId: z.uuid('That PDF is not valid. Upload it again.'),
        copies: z.number().int().min(1, 'Choose at least 1 copy.'),
        /** Page range as typed, e.g. "1-3,5". Empty or "all" means every page. */
        pages: z.string().max(200, 'That page range is too long.'),
      }),
    )
    .min(1, 'Add a PDF to your order first.')
    .max(MAX_ORDER_FILES, `An order can hold up to ${MAX_ORDER_FILES} PDFs.`),
});
export type CreateQuote = z.infer<typeof createQuoteSchema>;

/** "any" for the first free printer, or a printer's code. */
export const printerChoiceSchema = z.string().min(1).max(60);

export const confirmQuoteSchema = z.object({ printer: printerChoiceSchema });
export type ConfirmQuote = z.infer<typeof confirmQuoteSchema>;

const printerRefSchema = z.object({ code: z.string(), name: z.string(), model: z.string() });
export type PrinterRef = z.infer<typeof printerRefSchema>;

export const printerOptionSchema = z.object({
  /** "any", or a printer code. */
  choice: z.string(),
  printer: printerRefSchema.nullable(),
  bwPpm: z.number().int().nullable(),
  /** Estimated seconds from now until the order is ready, at the current demo speed. */
  etaSeconds: z.number().int(),
  /** Jobs this choice would wait behind. */
  jobsAhead: z.number().int(),
  /** Seconds until this printer finishes the work it already has (0 = free now). Null for "any". */
  freeInSeconds: z.number().int().nullable(),
  /** Closed by the operator: can't be chosen. */
  isPaused: z.boolean(),
  /** Tray empty, waiting for the operator. */
  isOutOfPaper: z.boolean(),
});
export type PrinterOption = z.infer<typeof printerOptionSchema>;

export const quoteSchema = z.object({
  id: z.string(),
  items: z.array(
    z.object({
      uploadId: z.string(),
      name: z.string(),
      pageCount: z.number().int(),
      pages: z.array(z.number().int()),
      copies: z.number().int(),
      sheets: z.number().int(),
      subtotalPaise: z.number().int(),
    }),
  ),
  sheets: z.number().int(),
  subtotalPaise: z.number().int(),
  amountPaise: z.number().int(),
  minimumChargePaise: z.number().int(),
  expiresAt: z.string(),
  options: z.array(printerOptionSchema),
  /** Set once the quote has been confirmed. */
  jobId: z.string().nullable(),
});
export type Quote = z.infer<typeof quoteSchema>;
export const quoteResponseSchema = z.object({ quote: quoteSchema });

// ---- Jobs ----

export const jobStatusSchema = z.enum([
  'QUEUED',
  'PRINTING',
  'READY',
  'COLLECTED',
  'ON_HOLD',
  'FAILED',
  'CANCELLED',
]);
export type JobStatus = z.infer<typeof jobStatusSchema>;

/** Sheets of one order that came out of one printer (an order moved part-way has two). */
export const sheetPartSchema = z.object({ printer: printerRefSchema, sheets: z.number().int() });

export const jobSchema = z.object({
  id: z.string(),
  reference: z.string(),
  pickupToken: z.string(),
  status: jobStatusSchema,
  /** 1 = next in line. Null once printing has started. */
  queuePosition: z.number().int().nullable(),
  /** The printer the student asked for; null for "first free printer". */
  requestedPrinter: printerRefSchema.nullable(),
  /** The printer printing (or that printed) it; null while queued. */
  printer: printerRefSchema.nullable(),
  /** While printing: the operator is loading paper, back in this many seconds. */
  reloadSecondsLeft: z.number().nullable(),
  /** While printing: the tray is empty and the operator hasn't refilled it yet. */
  paperOut: z.object({ moveInSeconds: z.number().int() }).nullable(),
  /** The last time the order was moved off a printer, and why. */
  moved: z
    .object({ from: printerRefSchema, reason: z.enum(['OUT_OF_PAPER', 'PRINTER_CLOSED']) })
    .nullable(),
  /** Where the printed sheets are; more than one printer if it moved part-way. */
  parts: z.array(sheetPartSchema),
  totalSheets: z.number().int(),
  sheetsPrinted: z.number().int(),
  /** Estimated seconds until ready, at the current demo speed; null once ready. */
  etaSeconds: z.number().int().nullable(),
  amountPaise: z.number().int(),
  files: z.array(
    z.object({
      name: z.string(),
      pages: z.number().int(),
      copies: z.number().int(),
      sheets: z.number().int(),
    }),
  ),
  createdAt: z.string(),
  startedAt: z.string().nullable(),
  readyAt: z.string().nullable(),
  collectedAt: z.string().nullable(),
});
export type Job = z.infer<typeof jobSchema>;
export const jobResponseSchema = z.object({ job: jobSchema });
export const jobListResponseSchema = z.object({ jobs: z.array(jobSchema) });

// ---- Demo controls ----

export const DEMO_SPEEDS = [1, 5, 20] as const;
export const demoSpeedSchema = z.object({
  speed: z.union(
    DEMO_SPEEDS.map((s) => z.literal(s)) as [z.ZodLiteral<1>, z.ZodLiteral<5>, z.ZodLiteral<20>],
  ),
});

/** A printer out of paper this long (at demo speed 1) hands its work to the other printers. */
export const PRINTER_RESCUE_SECONDS = 30;

/** Paper is low at a quarter of the tray or less: the operator site starts warning. */
export const isLowPaper = (remaining: number, capacity: number) =>
  remaining <= Math.ceil(capacity / 4);
