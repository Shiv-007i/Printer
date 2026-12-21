import { boardSchema } from '@campusprint/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { tick } from '../src/modules/printing/worker.js';
import { app, operator, placeOrder, student, uploadPdf } from './helpers/agents.js';
import { PASSWORD, resetDb, seedBasics } from './helpers/db.js';

beforeEach(async () => {
  await resetDb();
  await seedBasics();
});

describe('operator sign-in', () => {
  it('keeps students and operators on their own sites', async () => {
    const asStudent = await request(app)
      .post('/api/operator/auth/login')
      .send({ email: '22cs001@xyzcollege.edu.in', password: PASSWORD });
    expect(asStudent.status).toBe(403);
    expect(asStudent.body.error.code).toBe('WRONG_SITE');

    const asOperator = await request(app)
      .post('/api/auth/login')
      .send({ email: 'operator1@xyzcollege.edu.in', password: PASSWORD });
    expect(asOperator.status).toBe(403);
  });

  it('uses its own cookie, so a student sign-in never opens the operator API', async () => {
    const op = await operator();
    const me = await op.get('/api/operator/auth/me');
    expect(me.body.user).toMatchObject({ role: 'OPERATOR' });
    // The operator's cookie is scoped to /api/operator: the student API sees no one.
    expect((await op.get('/api/auth/me')).body.user).toBeNull();

    const s = await student(1);
    expect((await s.get('/api/operator/board')).status).toBe(401);
    expect((await request(app).get('/api/operator/board')).status).toBe(401);
  });
});

describe('operator board and controls', () => {
  it('shows printers, paper and the queue with student names', async () => {
    const a = await student(1);
    await placeOrder(a, [{ uploadId: await uploadPdf(a, 3) }], 'hp-laser-108w');
    const board = boardSchema.parse((await (await operator()).get('/api/operator/board')).body);
    expect(board.printers.map((p) => [p.name, p.paperRemaining, p.isOpen])).toEqual([
      ['Printer 1', 20, true],
      ['Printer 2', 25, true],
      ['Printer 3', 15, true],
    ]);
    expect(board.queue).toHaveLength(1);
    expect(board.queue[0]).toMatchObject({
      studentName: 'Aarav Sharma',
      requestedPrinter: 'Printer 1',
      status: 'QUEUED',
    });
    expect(board.printers[0]!.waitingForIt).toBe(1);
  });

  it('flags low paper and an empty tray', async () => {
    await prisma.printer.update({
      where: { code: 'hp-laser-108w' },
      data: { paperRemainingSheets: 4 },
    });
    await prisma.printer.update({
      where: { code: 'canon-lbp6030w' },
      data: { paperRemainingSheets: 0, paperOutAt: new Date() },
    });
    const board = boardSchema.parse((await (await operator()).get('/api/operator/board')).body);
    expect(board.printers.map((p) => [p.isLowPaper, p.isOutOfPaper])).toEqual([
      [true, false],
      [false, false],
      [true, true],
    ]);
    expect(board.printers[2]!.moveInSeconds).toBeGreaterThan(25);
  });

  it('refuses to refill a full tray', async () => {
    const res = await (await operator()).post('/api/operator/printers/hp-laser-108w/refill');
    expect(res.status).toBe(409);
  });

  it('closing a printer moves its jobs to the others at once', async () => {
    const a = await student(1);
    const printing = await placeOrder(a, [{ uploadId: await uploadPdf(a, 10) }]);
    const waiting = await placeOrder(
      a,
      [{ uploadId: await uploadPdf(a, 2) }],
      'brother-hl-l2440dw',
    );
    await tick(0);
    await tick(4000); // the Brother has printed 2 sheets of the first job
    const op = await operator();
    const res = await op.post('/api/operator/printers/brother-hl-l2440dw/close');
    expect(res.body).toMatchObject({ ok: true, moved: 2 });

    const first = await prisma.printJob.findUniqueOrThrow({ where: { id: printing } });
    expect(first).toMatchObject({ status: 'QUEUED', printerId: null, sheetsPrinted: 2 });
    const second = await prisma.printJob.findUniqueOrThrow({ where: { id: waiting } });
    expect(second.requestedPrinterId).toBeNull();

    await tick(0); // the other two printers pick them up, oldest first
    const codes = await prisma.printJob.findMany({
      where: { id: { in: [printing, waiting] } },
      orderBy: { queueSequence: 'asc' },
      include: { printer: true },
    });
    expect(codes.map((j) => j.printer?.code)).toEqual(['hp-laser-108w', 'canon-lbp6030w']);

    // A closed printer can't be chosen for a new order.
    const uploadId = await uploadPdf(a, 1);
    const quote = await a.post('/api/quotes').send({ items: [{ uploadId, copies: 1, pages: '' }] });
    const confirm = await a
      .post(`/api/quotes/${quote.body.quote.id}/confirm`)
      .send({ printer: 'brother-hl-l2440dw' });
    expect(confirm.body.error.code).toBe('PRINTER_CLOSED');

    await op.post('/api/operator/printers/brother-hl-l2440dw/open');
    expect(
      (await prisma.printer.findUniqueOrThrow({ where: { code: 'brother-hl-l2440dw' } })).isPaused,
    ).toBe(false);
  });

  it('opens and closes the shop', async () => {
    const op = await operator();
    await op.put('/api/operator/shop').send({ isOpen: false });
    expect((await request(app).get('/api/shop/status')).body.isOpen).toBe(false);
  });
});
