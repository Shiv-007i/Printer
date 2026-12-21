import type { ShopStatus } from '@campusprint/shared';
import { Router } from 'express';
import { config } from '../../config.js';
import { prisma } from '../../lib/prisma.js';

export const shopRouter = Router();

/** Public: shop open/closed, the printers and how many jobs are waiting. */
shopRouter.get('/status', async (_req, res) => {
  const [settings, printers, queueLength, printing] = await Promise.all([
    prisma.shopSettings.findUnique({ where: { id: 1 } }),
    prisma.printer.findMany({ orderBy: { name: 'asc' } }),
    prisma.printJob.count({ where: { status: { in: ['QUEUED', 'PRINTING'] } } }),
    prisma.printJob.findMany({ where: { status: 'PRINTING' }, select: { printerId: true } }),
  ]);
  const busy = new Set(printing.map((j) => j.printerId));

  res.json({
    isOpen: settings?.isOpen ?? false,
    closedMessage: settings?.closedMessage ?? null,
    queueLength,
    printers: printers.map((p) => ({
      name: p.name,
      model: p.model,
      isPaused: p.isPaused,
      isPrinting: busy.has(p.id),
      bwPpm: p.bwPpm,
      colourSupported: p.colourSupported,
      duplexSupported: p.duplexSupported,
      paperRemainingSheets: p.paperRemainingSheets,
      paperCapacitySheets: p.paperCapacitySheets,
    })),
    limits: {
      maxUploadMb: config.MAX_UPLOAD_MB,
      maxPdfPages: config.MAX_PDF_PAGES,
      maxCopies: config.MAX_COPIES,
    },
  } satisfies ShopStatus);
});
