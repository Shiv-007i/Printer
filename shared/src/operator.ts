import { z } from 'zod';
import { jobStatusSchema, sheetPartSchema } from './orders.js';

/** The operator site's live view of the shop. */

export const boardJobSchema = z.object({
  id: z.string(),
  reference: z.string(),
  pickupToken: z.string(),
  status: jobStatusSchema,
  studentName: z.string(),
  rollNumber: z.string().nullable(),
  totalSheets: z.number().int(),
  sheetsPrinted: z.number().int(),
  /** Printer name the student asked for, if any. */
  requestedPrinter: z.string().nullable(),
  /** Printer name printing it, if any. */
  printer: z.string().nullable(),
  parts: z.array(sheetPartSchema),
  wasMoved: z.boolean(),
  createdAt: z.string(),
  readyAt: z.string().nullable(),
});
export type BoardJob = z.infer<typeof boardJobSchema>;

export const boardPrinterSchema = z.object({
  code: z.string(),
  name: z.string(),
  model: z.string(),
  bwPpm: z.number().int(),
  isOpen: z.boolean(),
  paperRemaining: z.number().int(),
  paperCapacity: z.number().int(),
  isLowPaper: z.boolean(),
  /** Tray empty and not being refilled: the operator must act. */
  isOutOfPaper: z.boolean(),
  /** Out of paper: seconds until its work moves to another printer (0 = already moved). */
  moveInSeconds: z.number().int().nullable(),
  /** Refill under way: seconds left. */
  refillSecondsLeft: z.number().int().nullable(),
  reloadSeconds: z.number().int(),
  job: boardJobSchema.nullable(),
  /** Jobs in the queue that asked for this printer. */
  waitingForIt: z.number().int(),
});
export type BoardPrinter = z.infer<typeof boardPrinterSchema>;

export const boardSchema = z.object({
  shopOpen: z.boolean(),
  demoSpeed: z.number().int(),
  printers: z.array(boardPrinterSchema),
  /** Waiting and printing, in queue order. */
  queue: z.array(boardJobSchema),
  /** Printed, waiting at the counter. */
  ready: z.array(boardJobSchema),
});
export type Board = z.infer<typeof boardSchema>;

export const shopOpenSchema = z.object({ isOpen: z.boolean() });
