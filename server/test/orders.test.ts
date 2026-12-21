import { apiErrorSchema, jobResponseSchema, quoteResponseSchema } from '@campusprint/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { placeOrder, student, uploadPdf } from './helpers/agents.js';
import { resetDb, seedBasics } from './helpers/db.js';

const code = (body: unknown) => apiErrorSchema.parse(body).error.code;

beforeEach(async () => {
  await resetDb();
  await seedBasics();
});

describe('POST /api/quotes', () => {
  it('prices several PDFs on the server, with the minimum charge once', async () => {
    const a = await student(1);
    const one = await uploadPdf(a, 3, 'dbms.pdf');
    const two = await uploadPdf(a, 7, 'physics.pdf');
    const res = await a.post('/api/quotes').send({
      items: [
        { uploadId: one, copies: 2, pages: '' },
        { uploadId: two, copies: 1, pages: '1-3, 7', amountPaise: 1, price: 0 },
      ],
      amountPaise: 1,
    });
    expect(res.status).toBe(201);
    const { quote } = quoteResponseSchema.parse(res.body);
    expect(quote.items.map((i) => [i.name, i.pages, i.copies, i.subtotalPaise])).toEqual([
      ['dbms.pdf', [1, 2, 3], 2, 1200],
      ['physics.pdf', [1, 2, 3, 7], 1, 800],
    ]);
    expect(quote).toMatchObject({ sheets: 10, amountPaise: 2000 });
    // "First free printer" plus each of the three printers.
    expect(quote.options.map((o) => o.choice)).toEqual([
      'any',
      'brother-hl-l2440dw',
      'hp-laser-108w',
      'canon-lbp6030w',
    ]);
  });

  it('rejects a bad page range with the file name', async () => {
    const a = await student(1);
    const id = await uploadPdf(a, 3, 'dbms.pdf');
    const res = await a
      .post('/api/quotes')
      .send({ items: [{ uploadId: id, copies: 1, pages: '1-5' }] });
    expect(res.status).toBe(422);
    expect(res.body.error.message).toMatch(/^dbms\.pdf: This PDF has 3 pages/);
  });

  it("won't quote another student's PDF", async () => {
    const theirs = await uploadPdf(await student(2), 2);
    const res = await (
      await student(1)
    )
      .post('/api/quotes')
      .send({ items: [{ uploadId: theirs, copies: 1, pages: '' }] });
    expect(res.status).toBe(404);
  });

  it('needs a login', async () => {
    const { app } = await import('./helpers/agents.js');
    const request = (await import('supertest')).default;
    expect((await request(app).post('/api/quotes').send({ items: [] })).status).toBe(401);
  });
});

describe('POST /api/quotes/:id/confirm', () => {
  async function quoteFor(pages = 3) {
    const a = await student(1);
    const uploadId = await uploadPdf(a, pages);
    const res = await a.post('/api/quotes').send({ items: [{ uploadId, copies: 1, pages: '' }] });
    return { a, uploadId, quoteId: (res.body as { quote: { id: string } }).quote.id };
  }

  it('queues the order with the next queue number and a random token', async () => {
    const { a, uploadId, quoteId } = await quoteFor();
    const res = await a.post(`/api/quotes/${quoteId}/confirm`).send({ printer: 'any' });
    expect(res.status).toBe(201);
    const { job } = jobResponseSchema.parse(res.body);
    expect(job).toMatchObject({
      status: 'QUEUED',
      queuePosition: 1,
      totalSheets: 3,
      amountPaise: 600,
      reference: 'CP-0001',
    });
    expect(job.pickupToken).toMatch(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
    const row = await prisma.printJob.findUniqueOrThrow({ where: { id: job.id } });
    expect(row.queueSequence).toBe(1n);
    expect((await prisma.upload.findUniqueOrThrow({ where: { id: uploadId } })).status).toBe(
      'USED',
    );
  });

  it('creates exactly one job however many times it is confirmed', async () => {
    const { a, quoteId } = await quoteFor();
    const results = await Promise.all(
      [1, 2, 3, 4].map(() => a.post(`/api/quotes/${quoteId}/confirm`).send({ printer: 'any' })),
    );
    const ids = new Set(results.map((r) => (r.body as { job: { id: string } }).job.id));
    expect(ids.size).toBe(1);
    expect(await prisma.printJob.count()).toBe(1);
    const again = await a.post(`/api/quotes/${quoteId}/confirm`).send({ printer: 'any' });
    expect(again.status).toBe(200);
  });

  it("won't order the same PDF twice through a second quote", async () => {
    const { a, uploadId, quoteId } = await quoteFor();
    const second = await a
      .post('/api/quotes')
      .send({ items: [{ uploadId, copies: 1, pages: '' }] });
    await a.post(`/api/quotes/${quoteId}/confirm`).send({ printer: 'any' });
    const res = await a
      .post(`/api/quotes/${second.body.quote.id}/confirm`)
      .send({ printer: 'any' });
    expect(res.status).toBe(410);
    expect(code(res.body)).toBe('UPLOAD_GONE');
    expect(await prisma.printJob.count()).toBe(1);
  });

  it('records the printer the student picked', async () => {
    const { a, quoteId } = await quoteFor();
    const res = await a.post(`/api/quotes/${quoteId}/confirm`).send({ printer: 'canon-lbp6030w' });
    expect(jobResponseSchema.parse(res.body).job.requestedPrinter?.model).toBe(
      'Canon imageCLASS LBP6030W',
    );
  });

  it('refuses an unknown printer, an expired price and a closed shop', async () => {
    const { a, quoteId } = await quoteFor();
    expect(
      code((await a.post(`/api/quotes/${quoteId}/confirm`).send({ printer: 'laserjet' })).body),
    ).toBe('UNKNOWN_PRINTER');

    await prisma.shopSettings.update({ where: { id: 1 }, data: { isOpen: false } });
    expect(
      code((await a.post(`/api/quotes/${quoteId}/confirm`).send({ printer: 'any' })).body),
    ).toBe('SHOP_CLOSED');

    await prisma.quote.update({
      where: { id: quoteId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(
      code((await a.post(`/api/quotes/${quoteId}/confirm`).send({ printer: 'any' })).body),
    ).toBe('QUOTE_EXPIRED');
    expect(await prisma.printJob.count()).toBe(0);
  });

  it("can't confirm another student's quote", async () => {
    const { quoteId } = await quoteFor();
    const res = await (
      await student(2)
    )
      .post(`/api/quotes/${quoteId}/confirm`)
      .send({ printer: 'any' });
    expect(res.status).toBe(404);
  });
});

describe('jobs', () => {
  it("lists only the student's own jobs and hides others' as not found", async () => {
    const a = await student(1);
    const jobId = await placeOrder(a, [{ uploadId: await uploadPdf(a, 2) }]);
    const b = await student(2);
    expect((await b.get('/api/jobs')).body.jobs).toEqual([]);
    expect((await b.get(`/api/jobs/${jobId}`)).status).toBe(404);
    expect((await a.get('/api/jobs')).body.jobs).toHaveLength(1);
  });

  it('can only be collected once it is ready', async () => {
    const a = await student(1);
    const jobId = await placeOrder(a, [{ uploadId: await uploadPdf(a, 2) }]);
    const early = await a.post(`/api/jobs/${jobId}/collect`);
    expect(code(early.body)).toBe('NOT_READY');

    await prisma.printJob.update({
      where: { id: jobId },
      data: { status: 'READY', sheetsPrinted: 2 },
    });
    const res = await a.post(`/api/jobs/${jobId}/collect`);
    expect(jobResponseSchema.parse(res.body).job.status).toBe('COLLECTED');
    expect((await a.post(`/api/jobs/${jobId}/collect`)).status).toBe(200);
  });
});
