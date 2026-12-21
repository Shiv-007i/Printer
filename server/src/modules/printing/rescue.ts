import type { Prisma } from '../../generated/prisma/client.js';

export type RescueReason = 'OUT_OF_PAPER' | 'PRINTER_CLOSED';

/**
 * Hands a printer's work to the other printers: its current job goes back to the queue (keeping
 * its place at the front, and the sheets already printed), and jobs waiting for this printer
 * may now go to any printer. Run inside a transaction.
 */
export async function moveWorkOff(
  tx: Prisma.TransactionClient,
  printerId: string,
  reason: RescueReason,
  actorUserId: string | null = null,
) {
  const printing = await tx.printJob.findFirst({ where: { printerId, status: 'PRINTING' } });
  if (printing) {
    await tx.printJob.update({
      where: { id: printing.id },
      data: { status: 'QUEUED', printerId: null, requestedPrinterId: null },
    });
    await tx.auditEvent.create({
      data: {
        jobId: printing.id,
        actorUserId,
        type: 'JOB_MOVED',
        fromStatus: 'PRINTING',
        toStatus: 'QUEUED',
        reason,
        meta: { fromPrinterId: printerId, sheetsDone: printing.sheetsPrinted },
      },
    });
  }

  const waiting = await tx.printJob.findMany({
    where: { requestedPrinterId: printerId, status: 'QUEUED' },
    select: { id: true },
  });
  if (waiting.length) {
    await tx.printJob.updateMany({
      where: { id: { in: waiting.map((j) => j.id) } },
      data: { requestedPrinterId: null },
    });
    await tx.auditEvent.createMany({
      data: waiting.map((j) => ({
        jobId: j.id,
        actorUserId,
        type: 'JOB_MOVED',
        fromStatus: 'QUEUED' as const,
        toStatus: 'QUEUED' as const,
        reason,
        meta: { fromPrinterId: printerId, sheetsDone: 0 },
      })),
    });
  }
  return { moved: (printing ? 1 : 0) + waiting.length };
}
