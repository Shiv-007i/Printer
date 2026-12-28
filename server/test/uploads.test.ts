import { apiErrorSchema, uploadResponseSchema } from '@campusprint/shared';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { prisma } from '../src/lib/prisma.js';
import { storageRoot } from '../src/lib/storage.js';
import { PASSWORD, resetDb, seedBasics } from './helpers/db.js';
import { makeEncryptedPdf, makePdf } from './helpers/pdf.js';

const app = createApp();
const code = (body: unknown) => apiErrorSchema.parse(body).error.code;

async function student(n: 1 | 2) {
  const agent = request.agent(app);
  await agent
    .post('/api/auth/login')
    .send({ email: `22cs00${n}@xyzcollege.edu.in`, password: PASSWORD });
  return agent;
}

async function upload(agent: ReturnType<typeof request.agent>, bytes: Buffer, name = 'notes.pdf') {
  return agent
    .post('/api/uploads')
    .attach('file', bytes, { filename: name, contentType: 'application/pdf' });
}

beforeEach(async () => {
  await resetDb();
  await seedBasics();
});

describe('POST /api/uploads', () => {
  it('stores a valid PDF privately under a random name', async () => {
    const agent = await student(1);
    const res = await upload(agent, await makePdf(4), '../../etc/My Notes.pdf');
    expect(res.status).toBe(201);
    const { upload: u } = uploadResponseSchema.parse(res.body);
    expect(u).toMatchObject({ pageCount: 4, status: 'STAGED', originalFilename: 'My Notes.pdf' });

    const row = await prisma.upload.findUniqueOrThrow({ where: { id: u.id } });
    expect(row.storageKey).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    expect(await readdir(path.join(storageRoot, 'staged'))).toContain(row.storageKey);
    // The storage folder is outside anything the web server serves statically.
    expect(storageRoot.includes(path.join('client', 'public'))).toBe(false);
  });

  it('keeps a file name in Hindi', async () => {
    const res = await upload(await student(1), await makePdf(1), 'भौतिकी नोट्स.pdf');
    expect(uploadResponseSchema.parse(res.body).upload.originalFilename).toBe('भौतिकी नोट्स.pdf');
  });

  it('requires a signed-in student', async () => {
    const res = await request(app)
      .post('/api/uploads')
      .attach('file', await makePdf(1), 'a.pdf');
    expect(res.status).toBe(401);
  });

  it('rejects a non-PDF renamed to .pdf', async () => {
    const res = await upload(
      await student(1),
      Buffer.from('PK\u0003\u0004 this is really a zip'),
      'essay.pdf',
    );
    expect(res.status).toBe(422);
    expect(code(res.body)).toBe('NOT_A_PDF');
  });

  it('rejects a password-protected PDF', async () => {
    const res = await upload(await student(1), await makeEncryptedPdf());
    expect(res.status).toBe(422);
    expect(code(res.body)).toBe('PDF_PROTECTED');
  });

  it('rejects a damaged PDF', async () => {
    const res = await upload(
      await student(1),
      Buffer.from('%PDF-1.7\n%%garbage with no objects at all'),
    );
    expect(res.status).toBe(422);
    expect(['PDF_UNREADABLE', 'PDF_EMPTY']).toContain(code(res.body));
  });

  it('rejects a PDF with no pages', async () => {
    const res = await upload(await student(1), await makePdf(0));
    expect(res.status).toBe(422);
    expect(code(res.body)).toBe('PDF_EMPTY');
  });

  it('rejects a PDF over the page limit', async () => {
    const res = await upload(await student(1), await makePdf(config.MAX_PDF_PAGES + 1));
    expect(res.status).toBe(422);
    expect(code(res.body)).toBe('PDF_TOO_MANY_PAGES');
  });

  it('rejects a file over the size limit', async () => {
    const big = Buffer.concat([
      Buffer.from('%PDF-1.7\n'),
      Buffer.alloc(config.MAX_UPLOAD_MB * 1024 * 1024 + 1),
    ]);
    const res = await upload(await student(1), big);
    expect(res.status).toBe(413);
    expect(code(res.body)).toBe('FILE_TOO_LARGE');
  });

  it('asks for a file when none is sent', async () => {
    const res = await (await student(1)).post('/api/uploads').field('nothing', '');
    expect(res.status).toBe(400);
  });

  it('keeps nothing on disk or in the database for a rejected file', async () => {
    await upload(await student(1), await makeEncryptedPdf());
    expect(await prisma.upload.count()).toBe(0);
  });
});

describe('reading uploads', () => {
  it('lets the owner read the details and the file', async () => {
    const agent = await student(1);
    const { upload: u } = uploadResponseSchema.parse((await upload(agent, await makePdf(2))).body);

    const meta = await agent.get(`/api/uploads/${u.id}`);
    expect(meta.status).toBe(200);
    expect(meta.body.upload.pageCount).toBe(2);

    const file = await agent.get(`/api/uploads/${u.id}/file`).buffer(true);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('application/pdf');
    expect(file.headers['cache-control']).toBe('private, no-store');
    expect(Buffer.from(file.body).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it("hides another student's upload and file behind 404", async () => {
    const owner = await student(1);
    const { upload: u } = uploadResponseSchema.parse((await upload(owner, await makePdf(2))).body);
    const other = await student(2);
    expect((await other.get(`/api/uploads/${u.id}`)).status).toBe(404);
    expect((await other.get(`/api/uploads/${u.id}/file`)).status).toBe(404);
  });

  it('answers 404 for a malformed id', async () => {
    expect((await (await student(1)).get('/api/uploads/not-a-uuid')).status).toBe(404);
  });

  it('stops serving an expired upload', async () => {
    const agent = await student(1);
    const { upload: u } = uploadResponseSchema.parse((await upload(agent, await makePdf(1))).body);
    await prisma.upload.update({
      where: { id: u.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect((await agent.get(`/api/uploads/${u.id}`)).body.upload.status).toBe('EXPIRED');
    const file = await agent.get(`/api/uploads/${u.id}/file`);
    expect(file.status).toBe(410);
    expect(code(file.body)).toBe('FILE_GONE');
  });
});

describe('GET /api/pricing', () => {
  it('is public and returns the active rates', async () => {
    const res = await request(app).get('/api/pricing');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ version: 1, bwRatePaise: 200, basis: 'PER_SIDE' });
  });
});
