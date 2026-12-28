import {
  demoSpeedSchema,
  isLowPaper,
  loginSchema,
  PRINTER_RESCUE_SECONDS,
  shopOpenSchema,
  type Board,
  type BoardJob,
  type MeResponse,
} from '@campusprint/shared';
import bcrypt from 'bcryptjs';
import { Router, type Request } from 'express';
import { prisma } from '../../lib/prisma.js';
import { loadUser, requireAuth, requireRole } from '../../middleware/auth.js';
import { HttpError, notFound } from '../../middleware/errors.js';
import { OPERATOR_COOKIE, OPERATOR_API } from '../../middleware/session.js';
import { parseBody } from '../../middleware/validate.js';
import { DUMMY_HASH, loginLimiter, startSession, toPublic } from '../auth/routes.js';
import { jobHistory, sheetParts } from '../jobs/history.js';
import { moveWorkOff } from '../printing/rescue.js';

/**
 * The operator site's API, mounted at /api/operator with its own session cookie. Only OPERATOR
 * accounts can sign in here, and only here.
 */
export const operatorRouter = Router();

operatorRouter.post('/auth/login', ...loginLimiter, async (req, res) => {
  const input = parseBody(loginSchema, req);
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'That email and password don\u2019t match.');
  }
  if (user.role !== 'OPERATOR') {
    throw new HttpError(
      403,
      'WRONG_SITE',
      'This is the shop operator site. Students order on the student site.',
    );
  }
  await startSession(req, user.id);
  res.json({ user: toPublic(user) } satisfies MeResponse);
});

operatorRouter.post('/auth/logout', async (req, res) => {
  await new Promise<void>((resolve, reject) =>
    req.session.destroy((err) => (err ? reject(err) : resolve())),
  );
  res.clearCookie(OPERATOR_COOKIE, { path: OPERATOR_API });
  res.status(204).end();
});

operatorRouter.get('/auth/me', async (req, res) => {
  const found = await loadUser(req);
  res.json({ user: found?.role === 'OPERATOR' ? toPublic(found) : null } satisfies MeResponse);
});

// Everything below is for signed-in operators only.
operatorRouter.use(requireAuth, requireRole('OPERATOR'));

/** The whole shop at a glance: printers, paper, the queue and prints waiting at the counter. */
operatorRouter.get('/board', async (_req, res) => {
  const now = new Date();
  const [settings, printers, jobs] = await Promise.all([
    prisma.shopSettings.findUnique({ where: { id: 1 } }),
    prisma.printer.findMany({ orderBy: { name: 'asc' } }),
    prisma.printJob.findMany({
      where: { status: { in: ['QUEUED', 'PRINTING', 'READY'] } },
      orderBy: { queueSequence: 'asc' },
      include: { user: { select: { name: true, rollNumber: true } } },
    }),
  ]);
  const speed = settings?.demoSpeed ?? 1;
  const history = await jobHistory(
    jobs.map((j) => j.id),
    printers,
  );
  const byId = new Map(printers.map((p) => [p.id, p]));

  const toBoardJob = (j: (typeof jobs)[number]): BoardJob => {
    const moves = history.get(j.id)?.moves ?? [];
    const printer = j.printerId ? byId.get(j.printerId)! : null;
    return {
      id: j.id,
      reference: j.jobReference,
      pickupToken: j.pickupToken,
      status: j.status,
      studentName: j.user.name,
      rollNumber: j.user.rollNumber,
      totalSheets: j.totalSheets,
      sheetsPrinted: j.sheetsPrinted,
      requestedPrinter: j.requestedPrinterId
        ? (byId.get(j.requestedPrinterId)?.name ?? null)
        : null,
      printer: printer?.name ?? null,
      parts: sheetParts(moves, printer, j.sheetsPrinted),
      wasMoved: moves.length > 0,
      createdAt: j.createdAt.toISOString(),
      readyAt: j.readyAt?.toISOString() ?? null,
    };
  };

  const board: Board = {
    shopOpen: settings?.isOpen ?? false,
    demoSpeed: speed,
    printers: printers.map((p) => {
      const refilling = p.reloadingUntil && p.reloadingUntil > now;
      const out = p.paperRemainingSheets === 0 && !refilling;
      const printing = jobs.find((j) => j.status === 'PRINTING' && j.printerId === p.id);
      const waited = p.paperOutAt ? (now.getTime() - p.paperOutAt.getTime()) / 1000 : 0;
      return {
        code: p.code,
        name: p.name,
        model: p.model,
        bwPpm: p.bwPpm,
        isOpen: !p.isPaused,
        paperRemaining: p.paperRemainingSheets,
        paperCapacity: p.paperCapacitySheets,
        isLowPaper: isLowPaper(p.paperRemainingSheets, p.paperCapacitySheets),
        isOutOfPaper: out,
        moveInSeconds: out ? Math.max(0, Math.ceil(PRINTER_RESCUE_SECONDS / speed - waited)) : null,
        refillSecondsLeft: refilling
          ? Math.ceil((p.reloadingUntil!.getTime() - now.getTime()) / 1000)
          : null,
        reloadSeconds: p.paperReloadSeconds,
        job: printing ? toBoardJob(printing) : null,
        waitingForIt: jobs.filter((j) => j.status === 'QUEUED' && j.requestedPrinterId === p.id)
          .length,
      };
    }),
    queue: jobs.filter((j) => j.status !== 'READY').map(toBoardJob),
    ready: jobs.filter((j) => j.status === 'READY').map(toBoardJob),
  };
  res.json(board);
});

async function findPrinter(req: Request) {
  const code = String(req.params.code);
  const printer = await prisma.printer.findUnique({ where: { code } });
  if (!printer) throw new HttpError(404, 'NOT_FOUND', "We couldn't find that printer.");
  return printer;
}

/** Load paper. The printer starts again once the refill time has passed. */
operatorRouter.post('/printers/:code/refill', async (req, res) => {
  const printer = await findPrinter(req);
  const now = new Date();
  if (printer.reloadingUntil && printer.reloadingUntil > now) {
    return res.json({ ok: true }); // already being refilled
  }
  if (printer.paperRemainingSheets === printer.paperCapacitySheets) {
    throw new HttpError(409, 'TRAY_FULL', `${printer.name}'s tray is already full.`);
  }
  const settings = await prisma.shopSettings.findUnique({ where: { id: 1 } });
  const speed = settings?.demoSpeed ?? 1;
  await prisma.$transaction([
    prisma.printer.update({
      where: { id: printer.id },
      data: {
        reloadingUntil: new Date(now.getTime() + (printer.paperReloadSeconds * 1000) / speed),
      },
    }),
    prisma.auditEvent.create({
      data: { actorUserId: req.user!.id, type: 'PAPER_REFILL', meta: { printerId: printer.id } },
    }),
  ]);
  res.json({ ok: true });
});

/** Close a printer: it takes no more jobs, and its current and waiting jobs move to the others. */
operatorRouter.post('/printers/:code/close', async (req, res) => {
  const printer = await findPrinter(req);
  const result = await prisma.$transaction(async (tx) => {
    await tx.printer.update({ where: { id: printer.id }, data: { isPaused: true } });
    await tx.auditEvent.create({
      data: { actorUserId: req.user!.id, type: 'PRINTER_CLOSED', meta: { printerId: printer.id } },
    });
    return moveWorkOff(tx, printer.id, 'PRINTER_CLOSED', req.user!.id);
  });
  res.json({ ok: true, moved: result.moved });
});

operatorRouter.post('/printers/:code/open', async (req, res) => {
  const printer = await findPrinter(req);
  await prisma.$transaction([
    prisma.printer.update({ where: { id: printer.id }, data: { isPaused: false } }),
    prisma.auditEvent.create({
      data: { actorUserId: req.user!.id, type: 'PRINTER_OPENED', meta: { printerId: printer.id } },
    }),
  ]);
  res.json({ ok: true });
});

/** Open or close the whole shop to new orders. Jobs already in the queue wait. */
operatorRouter.put('/shop', async (req, res) => {
  const { isOpen } = parseBody(shopOpenSchema, req);
  await prisma.shopSettings.update({ where: { id: 1 }, data: { isOpen } });
  res.json({ isOpen });
});

operatorRouter.put('/demo-speed', async (req, res) => {
  const { speed } = parseBody(demoSpeedSchema, req);
  await prisma.shopSettings.update({ where: { id: 1 }, data: { demoSpeed: speed } });
  res.json({ demoSpeed: speed });
});

operatorRouter.use(notFound);
