import type { Job } from '@campusprint/shared';
import { prisma } from '../../lib/prisma.js';
import { estimateQueue, printTime } from '../printing/estimate.js';
import { loadQueueState } from '../printing/state.js';

const ref = (p: { code: string; name: string; model: string } | null) =>
  p ? { code: p.code, name: p.name, model: p.model } : null;

/** A job as its owner sees it, with live queue position, progress and estimate. */
export async function toJobDto(jobId: string): Promise<Job> {
  const job = await prisma.printJob.findUniqueOrThrow({
    where: { id: jobId },
    include: {
      printer: true,
      requestedPrinter: true,
      quote: { include: { items: { include: { upload: true }, orderBy: { position: 'asc' } } } },
    },
  });
  const now = new Date();
  let queuePosition: number | null = null;
  let etaSeconds: number | null = null;
  let reloadSecondsLeft: number | null = null;

  if (job.status === 'QUEUED' || job.status === 'PRINTING') {
    const { sim, queue, speed } = await loadQueueState(now);
    if (job.status === 'QUEUED') {
      queuePosition = queue.findIndex((j) => j.id === job.id) + 1 || null;
      const eta = estimateQueue(sim, queue).get(job.id);
      etaSeconds = eta ? Math.ceil(eta.readySeconds / speed) : null;
    } else if (job.printer) {
      const p = sim.find((s) => s.id === job.printerId)!;
      etaSeconds = Math.ceil(printTime(p.busySheets, p, p.reloadingFor).seconds / speed);
      if (job.printer.reloadingUntil && job.printer.reloadingUntil > now) {
        reloadSecondsLeft = Math.ceil(
          (job.printer.reloadingUntil.getTime() - now.getTime()) / 1000,
        );
      }
    }
  }

  return {
    id: job.id,
    reference: job.jobReference,
    pickupToken: job.pickupToken,
    status: job.status,
    queuePosition,
    requestedPrinter: ref(job.requestedPrinter),
    printer: ref(job.printer),
    reloadSecondsLeft,
    totalSheets: job.totalSheets,
    sheetsPrinted: job.sheetsPrinted,
    etaSeconds,
    amountPaise: job.quote.amountPaise,
    files: job.quote.items.map((i) => ({
      name: i.upload.originalFilename,
      pages: i.selectedPages,
      copies: i.copies,
      sheets: i.sheets,
    })),
    createdAt: job.createdAt.toISOString(),
    startedAt: job.startedAt?.toISOString() ?? null,
    readyAt: job.readyAt?.toISOString() ?? null,
    collectedAt: job.collectedAt?.toISOString() ?? null,
  };
}
