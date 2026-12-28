import {
  calculateOrderPrice,
  confirmQuoteSchema,
  createQuoteSchema,
  parsePageRange,
  type PrinterOption,
  type Quote,
} from '@campusprint/shared';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { config } from '../../config.js';
import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { newPickupToken } from '../../lib/tokens.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import { parseBody } from '../../middleware/validate.js';
import { estimateQueue, printTime } from '../printing/estimate.js';
import { loadQueueState } from '../printing/state.js';
import { toJobDto } from '../jobs/dto.js';

/**
 * Ordering, in two steps: POST /api/quotes prices the basket on the server; POST
 * /api/quotes/:id/confirm puts it in the queue. There's no payment in the demo, so confirming is
 * the moment a job is created: once per quote, whatever the client sends or retries.
 */
export const quotesRouter = Router();
quotesRouter.use(requireAuth, requireRole('STUDENT'));

const quoteWithItems = {
  items: { include: { upload: true }, orderBy: { position: 'asc' } },
} as const;
type QuoteRow = Prisma.QuoteGetPayload<{ include: typeof quoteWithItems }>;

async function activePricing() {
  const pricing = await prisma.pricingConfig.findFirst({
    where: { isActive: true },
    orderBy: { version: 'desc' },
  });
  if (!pricing) throw new HttpError(503, 'NO_PRICING', 'Prices are not set up yet.');
  return pricing;
}

/** When an order of this size would be ready on each choice of printer, if placed now. */
export async function printerOptions(sheets: number): Promise<PrinterOption[]> {
  const { printers, sim, queue, speed } = await loadQueueState();
  const choices = [null, ...printers.toSorted((a, b) => a.name.localeCompare(b.name))];
  // When a printer finishes everything it has now: its current job plus queued jobs that asked for it.
  const freeIn = (id: string) => {
    const s = sim.find((x) => x.id === id)!;
    const mine = queue.filter((j) => j.requestedPrinterId === id).reduce((n, j) => n + j.sheets, 0);
    return printTime(s.busySheets + mine, s, s.reloadingFor).seconds;
  };
  return choices.map((p) => {
    const probe = { id: 'new-order', sheets, requestedPrinterId: p?.id ?? null };
    const eta = estimateQueue(sim, [...queue, probe]).get(probe.id);
    const ahead = queue.filter(
      (j) => p === null || j.requestedPrinterId === null || j.requestedPrinterId === p.id,
    );
    return {
      choice: p?.code ?? 'any',
      printer: p ? { code: p.code, name: p.name, model: p.model } : null,
      bwPpm: p?.bwPpm ?? null,
      etaSeconds: eta ? Math.ceil(eta.readySeconds / speed) : -1,
      jobsAhead: ahead.length,
      freeInSeconds: p ? Math.ceil(freeIn(p.id) / speed) : null,
      isPaused: p?.isPaused ?? false,
      isOutOfPaper: p ? p.paperRemainingSheets === 0 && !p.reloadingUntil : false,
    };
  });
}

async function toQuoteDto(q: QuoteRow): Promise<Quote> {
  const [pricing, job] = await Promise.all([
    prisma.pricingConfig.findFirst({ where: { version: q.pricingVersion } }),
    prisma.printJob.findUnique({ where: { quoteId: q.id }, select: { id: true } }),
  ]);
  return {
    id: q.id,
    items: q.items.map((i) => ({
      uploadId: i.uploadId,
      name: i.upload.originalFilename,
      pageCount: i.upload.pageCount,
      pages: i.pageList,
      copies: i.copies,
      sheets: i.sheets,
      subtotalPaise: i.subtotalPaise,
    })),
    sheets: q.sheets,
    subtotalPaise: q.subtotalPaise,
    amountPaise: q.amountPaise,
    minimumChargePaise: pricing?.minimumChargePaise ?? 0,
    expiresAt: q.expiresAt.toISOString(),
    options: job ? [] : await printerOptions(q.sheets),
    jobId: job?.id ?? null,
  };
}

const idSchema = z.uuid();

async function findOwnQuote(req: Request): Promise<QuoteRow> {
  const id = idSchema.safeParse(req.params.id);
  const quote = id.success
    ? await prisma.quote.findFirst({
        where: { id: id.data, userId: req.user!.id },
        include: quoteWithItems,
      })
    : null;
  if (!quote) throw new HttpError(404, 'NOT_FOUND', "We couldn't find that order.");
  return quote;
}

/** Prices the basket. Every PDF must be the student's own, still uploaded, and not yet ordered. */
quotesRouter.post('/', async (req, res) => {
  const body = parseBody(createQuoteSchema, req);
  const ids = body.items.map((i) => i.uploadId);
  if (new Set(ids).size !== ids.length) {
    throw new HttpError(400, 'DUPLICATE_PDF', 'The same PDF is in the order twice.');
  }
  const uploads = await prisma.upload.findMany({
    where: { id: { in: ids }, userId: req.user!.id },
  });
  const now = new Date();

  const lines = body.items.map((item) => {
    const upload = uploads.find((u) => u.id === item.uploadId);
    if (!upload)
      throw new HttpError(
        404,
        'UPLOAD_NOT_FOUND',
        "One of the PDFs couldn't be found. Upload it again.",
      );
    if (upload.status !== 'STAGED' || upload.expiresAt <= now) {
      throw new HttpError(
        410,
        'UPLOAD_GONE',
        `"${upload.originalFilename}" has expired or was already ordered. Upload it again.`,
      );
    }
    if (item.copies > config.MAX_COPIES) {
      throw new HttpError(400, 'TOO_MANY_COPIES', `Choose up to ${config.MAX_COPIES} copies.`);
    }
    const parsed = parsePageRange(item.pages, upload.pageCount);
    if (!parsed.ok) {
      throw new HttpError(422, 'INVALID_PAGES', `${upload.originalFilename}: ${parsed.message}`);
    }
    return { upload, pages: parsed.pages, copies: item.copies };
  });

  const pricing = await activePricing();
  const price = calculateOrderPrice(
    lines.map((l) => ({
      selectedPages: l.pages.length,
      copies: l.copies,
      colourMode: 'BW',
      sides: 'SINGLE',
    })),
    pricing,
  );

  const quote = await prisma.quote.create({
    data: {
      userId: req.user!.id,
      colourMode: 'BW',
      sides: 'SINGLE',
      billableUnits: price.billableUnits,
      sheets: price.sheets,
      subtotalPaise: price.subtotalPaise,
      amountPaise: price.amountPaise,
      pricingVersion: pricing.version,
      expiresAt: new Date(now.getTime() + config.QUOTE_TTL_MINUTES * 60_000),
      items: {
        create: lines.map((l, position) => ({
          uploadId: l.upload.id,
          position,
          pageList: l.pages,
          copies: l.copies,
          selectedPages: l.pages.length,
          billableUnits: price.items[position]!.billableUnits,
          sheets: price.items[position]!.sheets,
          subtotalPaise: price.items[position]!.subtotalPaise,
        })),
      },
    },
    include: quoteWithItems,
  });
  res.status(201).json({ quote: await toQuoteDto(quote) });
});

quotesRouter.get('/:id', async (req, res) => {
  res.json({ quote: await toQuoteDto(await findOwnQuote(req)) });
});

/**
 * Puts the order in the queue, exactly once. A repeat confirm (double tap, retry, two tabs)
 * gets the same job back: the job's quote_id is unique, and the PDFs flip from STAGED to USED
 * in the same transaction that takes the queue number.
 */
quotesRouter.post('/:id/confirm', async (req, res) => {
  const quote = await findOwnQuote(req);
  const { printer: choice } = parseBody(confirmQuoteSchema, req);

  const existing = await prisma.printJob.findUnique({ where: { quoteId: quote.id } });
  if (existing) return res.json({ job: await toJobDto(existing.id) });

  if (quote.expiresAt <= new Date()) {
    throw new HttpError(
      410,
      'QUOTE_EXPIRED',
      'This price has expired. Go back and continue again.',
    );
  }
  const settings = await prisma.shopSettings.findUnique({ where: { id: 1 } });
  if (!settings?.isOpen) {
    throw new HttpError(
      409,
      'SHOP_CLOSED',
      settings?.closedMessage ?? 'The print shop is closed right now.',
    );
  }
  const requested =
    choice === 'any' ? null : await prisma.printer.findUnique({ where: { code: choice } });
  if (choice !== 'any' && !requested) {
    throw new HttpError(422, 'UNKNOWN_PRINTER', 'Choose one of the shop printers.');
  }
  if (requested?.isPaused) {
    throw new HttpError(
      409,
      'PRINTER_CLOSED',
      `${requested.name} is closed right now. Choose another printer.`,
    );
  }
  const options = await printerOptions(quote.sheets);
  const eta = options.find((o) => o.choice === choice)?.etaSeconds ?? 0;

  try {
    const jobId = await prisma.$transaction(async (tx) => {
      const used = await tx.upload.updateMany({
        where: {
          id: { in: quote.items.map((i) => i.uploadId) },
          userId: req.user!.id,
          status: 'STAGED',
          expiresAt: { gt: new Date() },
        },
        data: { status: 'USED' },
      });
      if (used.count !== quote.items.length) {
        throw new HttpError(
          410,
          'UPLOAD_GONE',
          'A PDF in this order has expired or was already ordered. Upload it again.',
        );
      }
      const [row] = await tx.$queryRaw<{ seq: bigint }[]>`SELECT nextval('queue_seq') AS seq`;
      const seq = row!.seq;
      const job = await tx.printJob.create({
        data: {
          userId: req.user!.id,
          quoteId: quote.id,
          requestedPrinterId: requested?.id ?? null,
          pickupToken: newPickupToken(),
          queueSequence: seq,
          colourMode: quote.colourMode,
          sides: quote.sides,
          totalSheets: quote.sheets,
          estimatedServiceSeconds: Math.max(0, eta),
        },
      });
      await tx.auditEvent.create({
        data: {
          jobId: job.id,
          actorUserId: req.user!.id,
          type: 'ORDER_CONFIRMED',
          toStatus: 'QUEUED',
          meta: { amountPaise: quote.amountPaise, printer: choice },
        },
      });
      return job.id;
    });
    res.status(201).json({ job: await toJobDto(jobId) });
  } catch (error) {
    // Two confirms raced and the other one created the job. Depending on timing this one either
    // hits the unique quote_id, or waits on the PDFs' row locks and then finds them already used.
    // Either way, answer with the job that exists.
    const raced =
      (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') ||
      (error instanceof HttpError && error.code === 'UPLOAD_GONE');
    if (raced) {
      const job = await prisma.printJob.findUnique({ where: { quoteId: quote.id } });
      if (job) return res.json({ job: await toJobDto(job.id) });
    }
    throw error;
  }
});
