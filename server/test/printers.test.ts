import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { tick } from '../src/modules/printing/worker.js';
import { operator, placeOrder, student, uploadPdf } from './helpers/agents.js';
import { resetDb, seedBasics } from './helpers/db.js';

beforeEach(async () => {
  await resetDb();
  await seedBasics();
});

const job = (id: string) =>
  prisma.printJob.findUniqueOrThrow({ where: { id }, include: { printer: true } });
const printer = (code: string) => prisma.printer.findUniqueOrThrow({ where: { code } });

describe('virtual printers', () => {
  it('give the job to the fastest free printer and print at its speed', async () => {
    const a = await student(1);
    const id = await placeOrder(a, [{ uploadId: await uploadPdf(a, 6) }]);
    const t0 = new Date();
    await tick(0, t0); // picks it up
    expect((await job(id)).printer?.code).toBe('brother-hl-l2440dw');
    await tick(4000, t0); // 30 ppm: 2 sheets in 4 s
    expect((await job(id)).sheetsPrinted).toBe(2);
    await tick(8000, t0);
    const done = await job(id);
    expect(done).toMatchObject({ status: 'READY', sheetsPrinted: 6 });
    expect((await printer('brother-hl-l2440dw')).paperRemainingSheets).toBe(25 - 6);
  });

  it('stop when the tray runs dry and wait for the operator to refill it', async () => {
    const a = await student(1);
    // 18 sheets on the Canon, whose demo tray holds 15.
    const id = await placeOrder(a, [{ uploadId: await uploadPdf(a, 18) }], 'canon-lbp6030w');
    const t0 = new Date();
    await tick(0, t0);
    await tick(60_000, t0); // a minute would print 19, but the tray only has 15
    expect((await job(id)).sheetsPrinted).toBe(15);
    const canon = await printer('canon-lbp6030w');
    expect(canon).toMatchObject({ paperRemainingSheets: 0, reloadingUntil: null });
    expect(canon.paperOutAt?.getTime()).toBe(t0.getTime());

    // No automatic reload: 20 s later it's still waiting.
    await tick(20_000, new Date(t0.getTime() + 20_000));
    expect(await job(id)).toMatchObject({ sheetsPrinted: 15, status: 'PRINTING' });

    // The operator refills: 8 s, then it finishes the last 3 sheets.
    const op = await operator();
    expect((await op.post('/api/operator/printers/canon-lbp6030w/refill')).status).toBe(200);
    const refilledAt = (await printer('canon-lbp6030w')).reloadingUntil!;
    await tick(1000, new Date(refilledAt.getTime() - 1000)); // still loading
    expect((await job(id)).sheetsPrinted).toBe(15);
    await tick(10_000, refilledAt);
    expect(await job(id)).toMatchObject({ status: 'READY', sheetsPrinted: 18 });
    expect(await printer('canon-lbp6030w')).toMatchObject({
      paperRemainingSheets: 12,
      paperOutAt: null,
    });
  });

  it('move the rest of a job to another printer if nobody refills in 30 s', async () => {
    const a = await student(1);
    const id = await placeOrder(a, [{ uploadId: await uploadPdf(a, 18) }], 'canon-lbp6030w');
    const t0 = new Date();
    await tick(0, t0);
    await tick(60_000, t0); // prints 15, tray empty
    await tick(1000, new Date(t0.getTime() + 29_000));
    expect((await job(id)).printer?.code).toBe('canon-lbp6030w');

    await tick(1000, new Date(t0.getTime() + 30_000)); // waited 30 s: moved back to the queue
    expect(await job(id)).toMatchObject({
      status: 'QUEUED',
      printerId: null,
      requestedPrinterId: null,
      sheetsPrinted: 15,
    });
    await tick(10_000, new Date(t0.getTime() + 31_000)); // the Brother takes it and prints the last 3
    const done = await job(id);
    expect(done).toMatchObject({ status: 'READY', sheetsPrinted: 18 });
    expect(done.printer?.code).toBe('brother-hl-l2440dw');

    // The student is told where each part is.
    const res = await a.get(`/api/jobs/${id}`);
    expect(res.body.job.moved).toMatchObject({
      reason: 'OUT_OF_PAPER',
      from: { name: 'Printer 3' },
    });
    expect(res.body.job.parts).toEqual([
      { printer: expect.objectContaining({ name: 'Printer 3' }), sheets: 15 },
      { printer: expect.objectContaining({ name: 'Printer 2' }), sheets: 3 },
    ]);
  });

  it('leave a job for the printer the student picked', async () => {
    const a = await student(1);
    const id = await placeOrder(a, [{ uploadId: await uploadPdf(a, 2) }], 'hp-laser-108w');
    await prisma.printer.update({ where: { code: 'hp-laser-108w' }, data: { isPaused: true } });
    await tick(0);
    expect((await job(id)).status).toBe('QUEUED'); // the free Brother and Canon leave it alone
    await prisma.printer.update({ where: { code: 'hp-laser-108w' }, data: { isPaused: false } });
    await tick(0);
    expect((await job(id)).printer?.code).toBe('hp-laser-108w');
  });

  it('serve the queue in order, one job per printer at a time', async () => {
    const a = await student(1);
    const ids = [];
    for (let i = 0; i < 4; i++)
      ids.push(await placeOrder(a, [{ uploadId: await uploadPdf(a, 1) }]));
    await tick(0);
    const jobs = await Promise.all(ids.map(job));
    expect(jobs.map((j) => j.status)).toEqual(['PRINTING', 'PRINTING', 'PRINTING', 'QUEUED']);
    expect(jobs.slice(0, 3).map((j) => j.printer?.code)).toEqual([
      'brother-hl-l2440dw',
      'hp-laser-108w',
      'canon-lbp6030w',
    ]);
  });

  it('run faster at demo speed', async () => {
    await prisma.shopSettings.update({ where: { id: 1 }, data: { demoSpeed: 20 } });
    const a = await student(1);
    const id = await placeOrder(a, [{ uploadId: await uploadPdf(a, 10) }]);
    await tick(0);
    await tick(1000); // 30 ppm × 20 = 10 sheets a second
    expect((await job(id)).status).toBe('READY');
  });
});

describe('PUT /api/shop/demo-speed', () => {
  it('needs a login and accepts only the offered speeds', async () => {
    const { app } = await import('./helpers/agents.js');
    const request = (await import('supertest')).default;
    expect((await request(app).put('/api/shop/demo-speed').send({ speed: 5 })).status).toBe(401);
    const a = await student(1);
    expect((await a.put('/api/shop/demo-speed').send({ speed: 7 })).status).toBe(400);
    expect((await a.put('/api/shop/demo-speed').send({ speed: 5 })).status).toBe(200);
    expect((await a.get('/api/shop/status')).body.demoSpeed).toBe(5);
  });
});
