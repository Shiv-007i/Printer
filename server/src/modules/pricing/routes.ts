import type { Pricing } from '@campusprint/shared';
import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { HttpError } from '../../middleware/errors.js';

export const pricingRouter = Router();

/** Public: the rates in use. Quotes are still priced on the server; this is for display. */
pricingRouter.get('/', async (_req, res) => {
  const p = await prisma.pricingConfig.findFirst({
    where: { isActive: true },
    orderBy: { version: 'desc' },
  });
  if (!p) throw new HttpError(503, 'NO_PRICING', 'Prices are not set up yet.');
  res.json({
    version: p.version,
    basis: p.basis,
    bwRatePaise: p.bwRatePaise,
    colourRatePaise: p.colourRatePaise,
    minimumChargePaise: p.minimumChargePaise,
  } satisfies Pricing);
});
