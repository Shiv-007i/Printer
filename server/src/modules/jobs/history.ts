import type { z } from 'zod';
import type { sheetPartSchema } from '@campusprint/shared';
import { prisma } from '../../lib/prisma.js';

type Part = z.infer<typeof sheetPartSchema>;
type PrinterRef = { id: string; code: string; name: string; model: string };
export type MoveReason = 'OUT_OF_PAPER' | 'PRINTER_CLOSED';

interface MoveMeta {
  fromPrinterId: string;
  sheetsDone: number;
}

/**
 * Works out, from the job's move history, which printer printed which sheets (an order moved
 * part-way comes out of two printers) and the last move, for the student and the operator.
 */
export async function jobHistory(
  jobIds: string[],
  printers: PrinterRef[],
): Promise<Map<string, { moves: { from: PrinterRef; reason: MoveReason; sheetsDone: number }[] }>> {
  const events = jobIds.length
    ? await prisma.auditEvent.findMany({
        where: { jobId: { in: jobIds }, type: 'JOB_MOVED' },
        orderBy: { createdAt: 'asc' },
      })
    : [];
  const byId = new Map(printers.map((p) => [p.id, p]));
  const out = new Map(
    jobIds.map((id) => [
      id,
      { moves: [] as { from: PrinterRef; reason: MoveReason; sheetsDone: number }[] },
    ]),
  );
  for (const e of events) {
    const meta = e.meta as unknown as MoveMeta | null;
    const from = meta && byId.get(meta.fromPrinterId);
    if (!from || !e.jobId) continue;
    out
      .get(e.jobId)
      ?.moves.push({ from, reason: e.reason as MoveReason, sheetsDone: meta.sheetsDone });
  }
  return out;
}

/** Sheets per printer: what each move left behind, then the rest on the current printer. */
export function sheetParts(
  moves: { from: PrinterRef; sheetsDone: number }[],
  current: PrinterRef | null,
  sheetsPrinted: number,
): Part[] {
  const parts: Part[] = [];
  const add = (p: PrinterRef, sheets: number) => {
    if (sheets <= 0) return;
    const ref = { code: p.code, name: p.name, model: p.model };
    const same = parts.find((x) => x.printer.code === p.code);
    if (same) same.sheets += sheets;
    else parts.push({ printer: ref, sheets });
  };
  let done = 0;
  for (const m of moves) {
    add(m.from, m.sheetsDone - done);
    done = Math.max(done, m.sheetsDone);
  }
  if (current) add(current, sheetsPrinted - done);
  return parts;
}
