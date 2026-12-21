import { shopStatusSchema } from '@campusprint/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetDb, seedBasics } from './helpers/db.js';

beforeEach(async () => {
  await resetDb();
  await seedBasics();
});

describe('GET /api/shop/status', () => {
  it('is public and describes the virtual HP Laser 108w', async () => {
    const res = await request(createApp()).get('/api/shop/status');
    expect(res.status).toBe(200);
    expect(shopStatusSchema.parse(res.body)).toMatchObject({
      isOpen: true,
      queueLength: 0,
      printer: {
        model: 'HP Laser 108w',
        bwPpm: 20,
        colourSupported: false,
        duplexSupported: false,
        paperCapacitySheets: 150,
      },
    });
  });
});
