import { prisma } from '../../lib/prisma.js';
import type { SimJob, SimPrinter } from './estimate.js';

/** The printers and queue as they are right now, ready for estimateQueue. */
export async function loadQueueState(now = new Date()) {
  const [printers, active, settings] = await Promise.all([
    prisma.printer.findMany({ orderBy: [{ bwPpm: 'desc' }, { name: 'asc' }] }),
    prisma.printJob.findMany({
      where: { status: { in: ['QUEUED', 'PRINTING'] } },
      orderBy: { queueSequence: 'asc' },
      select: {
        id: true,
        status: true,
        printerId: true,
        requestedPrinterId: true,
        totalSheets: true,
        sheetsPrinted: true,
      },
    }),
    prisma.shopSettings.findUnique({ where: { id: 1 } }),
  ]);
  const speed = settings?.demoSpeed ?? 1;

  const sim: SimPrinter[] = printers.map((p) => {
    const printing = active.find((j) => j.status === 'PRINTING' && j.printerId === p.id);
    // Reloads are timed on the wall clock at the demo speed; convert back to real seconds.
    const reloadingFor = p.reloadingUntil
      ? Math.max(0, ((p.reloadingUntil.getTime() - now.getTime()) / 1000) * speed)
      : 0;
    return {
      id: p.id,
      bwPpm: p.bwPpm,
      paperRemaining: p.paperRemainingSheets,
      paperCapacity: p.paperCapacitySheets,
      reloadSeconds: p.paperReloadSeconds,
      reloadingFor,
      busySheets: printing ? printing.totalSheets - printing.sheetsPrinted : 0,
      isPaused: p.isPaused,
    };
  });
  const queue: SimJob[] = active
    .filter((j) => j.status === 'QUEUED')
    // A job moved off a printer part-way only has its remaining sheets left to print.
    .map((j) => ({
      id: j.id,
      sheets: j.totalSheets - j.sheetsPrinted,
      requestedPrinterId: j.requestedPrinterId,
    }));

  return { printers, sim, queue, active, speed, settings };
}
