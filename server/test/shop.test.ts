import { shopStatusSchema } from '@campusprint/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { resetDb, seedBasics } from './helpers/db.js';

beforeEach(async () => {
  await resetDb();
  await seedBasics();
});

describe('GET /api/shop/status', () => {
  it('is public and lists the three virtual printers in order', async () => {
    const res = await request(createApp()).get('/api/shop/status');
    expect(res.status).toBe(200);
    const status = shopStatusSchema.parse(res.body);
    expect(status).toMatchObject({ isOpen: true, queueLength: 0 });
    expect(status.printers.map((p) => [p.name, p.model, p.bwPpm, p.paperCapacitySheets])).toEqual([
      ['Printer 1', 'HP Laser 108w', 20, 150],
      ['Printer 2', 'Brother HL-L2440DW', 30, 250],
      ['Printer 3', 'Canon imageCLASS LBP6030W', 19, 150],
    ]);
    expect(status.printers.every((p) => !p.colourSupported && !p.isPrinting)).toBe(true);
  });

  it('does not reveal internal printer ids', async () => {
    const res = await request(createApp()).get('/api/shop/status');
    const ids = (await prisma.printer.findMany()).map((p) => p.id);
    expect(ids.some((id) => JSON.stringify(res.body).includes(id))).toBe(false);
  });
});
