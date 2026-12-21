import { demoSpeedSchema, type ShopStatus } from '@campusprint/shared';
import { Router } from 'express';
import { config } from '../../config.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { parseBody } from '../../middleware/validate.js';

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
  const now = Date.now();

  res.json({
    isOpen: settings?.isOpen ?? false,
    closedMessage: settings?.closedMessage ?? null,
    queueLength,
    demoSpeed: settings?.demoSpeed ?? 1,
    printers: printers.map((p) => ({
      code: p.code,
      name: p.name,
      model: p.model,
      isPaused: p.isPaused,
      isPrinting: busy.has(p.id),
      reloadSecondsLeft:
        p.reloadingUntil && p.reloadingUntil.getTime() > now
          ? Math.ceil((p.reloadingUntil.getTime() - now) / 1000)
          : null,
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

/**
 * Demo control: run the virtual printers faster. With no shop-staff role yet, any signed-in
 * student may switch it (docs/decisions.md). It changes timing only, never prices or order.
 */
shopRouter.put('/demo-speed', requireAuth, async (req, res) => {
  const { speed } = parseBody(demoSpeedSchema, req);
  await prisma.shopSettings.update({ where: { id: 1 }, data: { demoSpeed: speed } });
  res.json({ demoSpeed: speed });
});
