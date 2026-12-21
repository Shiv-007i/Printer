import type { ShopStatus } from '@campusprint/shared';
import { Router } from 'express';
import { config } from '../../config.js';
import { prisma } from '../../lib/prisma.js';

export const shopRouter = Router();

/** Public: shop open/closed, the printer and how many jobs are waiting. */
shopRouter.get('/status', async (_req, res) => {
  const [settings, printer] = await Promise.all([
    prisma.shopSettings.findUnique({ where: { id: 1 } }),
    prisma.printer.findFirst({ orderBy: { createdAt: 'asc' } }),
  ]);
  const queueLength = printer
    ? await prisma.printJob.count({
        where: { printerId: printer.id, status: { in: ['QUEUED', 'PRINTING'] } },
      })
    : 0;

  res.json({
    isOpen: settings?.isOpen ?? false,
    closedMessage: settings?.closedMessage ?? null,
    queueLength,
    printer: printer
      ? {
          model: printer.model,
          isPaused: printer.isPaused,
          bwPpm: printer.bwPpm,
          colourSupported: printer.colourSupported,
          duplexSupported: printer.duplexSupported,
          paperRemainingSheets: printer.paperRemainingSheets,
          paperCapacitySheets: printer.paperCapacitySheets,
        }
      : null,
    limits: {
      maxUploadMb: config.MAX_UPLOAD_MB,
      maxPdfPages: config.MAX_PDF_PAGES,
      maxCopies: config.MAX_COPIES,
    },
  } satisfies ShopStatus);
});
