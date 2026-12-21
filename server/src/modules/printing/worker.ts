import { PRINTER_RESCUE_SECONDS } from '@campusprint/shared';
import { prisma } from '../../lib/prisma.js';
import { moveWorkOff } from './rescue.js';

/**
 * The virtual printers. Every tick each printer does one thing: finish a refill, pick up the next
 * job it may print, or print the sheets that fit in the time that passed. An empty tray stops the
 * printer until the operator refills it; if that takes too long, its work moves to the other
 * printers. Jobs only reach this loop after "Confirm order" has put them in the queue, once.
 */

const TICK_MS = 250;

/** Part-sheets carried between ticks, so slow ticks still add up to the right speed. */
const carry = new Map<string, number>();

export async function tick(elapsedMs: number, now = new Date()) {
  const settings = await prisma.shopSettings.findUnique({ where: { id: 1 } });
  const speed = settings?.demoSpeed ?? 1;
  const isOpen = settings?.isOpen ?? false;
  // Fastest first, so on a tie the quicker printer takes the waiting job.
  const printers = await prisma.printer.findMany({
    orderBy: [{ bwPpm: 'desc' }, { name: 'asc' }],
  });

  for (const printer of printers) {
    // 1. Paper being loaded: wait, then fill the tray.
    if (printer.reloadingUntil) {
      if (now < printer.reloadingUntil) continue;
      await prisma.printer.update({
        where: { id: printer.id },
        data: {
          reloadingUntil: null,
          paperOutAt: null,
          paperRemainingSheets: printer.paperCapacitySheets,
        },
      });
      printer.paperRemainingSheets = printer.paperCapacitySheets;
      printer.reloadingUntil = null;
      printer.paperOutAt = null;
      carry.set(printer.id, 0);
    }

    // Closed by the operator (a refill above still finishes).
    if (printer.isPaused) continue;

    // 2. Empty tray: wait for the operator. Waited too long? Give the work to the other printers.
    if (printer.paperRemainingSheets === 0) {
      const since = printer.paperOutAt ?? now;
      if (!printer.paperOutAt) {
        await prisma.printer.update({ where: { id: printer.id }, data: { paperOutAt: now } });
      } else if (now.getTime() - since.getTime() >= (PRINTER_RESCUE_SECONDS * 1000) / speed) {
        await prisma.$transaction((tx) => moveWorkOff(tx, printer.id, 'OUT_OF_PAPER'));
      }
      carry.set(printer.id, 0);
      continue;
    }

    // 3. Free: take the earliest job it's allowed to print.
    let job = await prisma.printJob.findFirst({
      where: { printerId: printer.id, status: 'PRINTING' },
    });
    if (!job) {
      if (!isOpen) continue;
      job = await takeNextJob(printer.id, now);
      if (!job) continue;
      carry.set(printer.id, 0);
    }

    // 4. Print what fits in the time that passed.
    const owed = (carry.get(printer.id) ?? 0) + ((elapsedMs / 1000) * speed * printer.bwPpm) / 60;
    const remaining = job.totalSheets - job.sheetsPrinted;
    const sheets = Math.min(Math.floor(owed), remaining, printer.paperRemainingSheets);
    carry.set(printer.id, owed - sheets);
    if (sheets === 0) continue;

    const done = sheets === remaining;
    const paperLeft = printer.paperRemainingSheets - sheets;
    await prisma.$transaction([
      prisma.printer.update({
        where: { id: printer.id },
        data: { paperRemainingSheets: paperLeft },
      }),
      prisma.printJob.update({
        where: { id: job.id },
        data: {
          sheetsPrinted: { increment: sheets },
          ...(done ? { status: 'READY', readyAt: now } : {}),
        },
      }),
      ...(done
        ? [
            prisma.auditEvent.create({
              data: { jobId: job.id, type: 'JOB_READY', fromStatus: 'PRINTING', toStatus: 'READY' },
            }),
          ]
        : []),
    ]);
    if (done) carry.set(printer.id, 0);
    // The tray ran dry: the printer stops until the operator refills it.
    if (paperLeft === 0) {
      await prisma.$transaction([
        prisma.printer.update({ where: { id: printer.id }, data: { paperOutAt: now } }),
        prisma.auditEvent.create({
          data: {
            type: 'PAPER_OUT',
            meta: { printerId: printer.id },
            ...(done ? {} : { jobId: job.id }),
          },
        }),
      ]);
    }
  }
}

/**
 * Moves the earliest queued job this printer may print (asked for it, or for any printer) to
 * PRINTING. Row locks and the one-PRINTING-job-per-printer index keep two printers from taking
 * the same job, or one printer from taking two.
 */
async function takeNextJob(printerId: string, now: Date) {
  return prisma.$transaction(async (tx) => {
    const [next] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM print_jobs
      WHERE status = 'QUEUED'
        AND (requested_printer_id IS NULL OR requested_printer_id = ${printerId}::uuid)
      ORDER BY queue_sequence
      LIMIT 1
      FOR UPDATE SKIP LOCKED`;
    if (!next) return null;
    const job = await tx.printJob.update({
      where: { id: next.id, status: 'QUEUED' },
      data: { status: 'PRINTING', printerId, startedAt: now },
    });
    await tx.auditEvent.create({
      data: {
        jobId: job.id,
        type: 'JOB_STARTED',
        fromStatus: 'QUEUED',
        toStatus: 'PRINTING',
        meta: { printerId },
      },
    });
    return job;
  });
}

/** Starts the loop in the API process. Returns a function that stops it. */
export function startPrinterWorker() {
  let last = Date.now();
  let running = false;
  const timer = setInterval(() => {
    if (running) return; // a slow tick is still going; skip rather than overlap
    running = true;
    const now = Date.now();
    tick(now - last, new Date(now))
      .catch((error: unknown) => console.error('Virtual printer error:', error))
      .finally(() => {
        last = now;
        running = false;
      });
  }, TICK_MS);
  return () => clearInterval(timer);
}
