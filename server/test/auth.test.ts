import { apiErrorSchema, meResponseSchema } from '@campusprint/shared';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { PASSWORD, resetDb, seedBasics } from './helpers/db.js';

const app = createApp();
const errorCode = (body: unknown) => apiErrorSchema.parse(body).error.code;

beforeEach(async () => {
  await resetDb();
  await seedBasics();
});

describe('signup', () => {
  const free = {
    rollNumber: '22cs003',
    email: '22CS003@xyzcollege.edu.in',
    password: 'longenough1',
  };

  it('creates a student from the college records and signs them in', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/signup').send(free);
    expect(res.status).toBe(201);
    const { user } = meResponseSchema.parse(res.body);
    // Name comes from the college records; input is normalised.
    expect(user).toMatchObject({ name: 'Vihaan Iyer', rollNumber: '22CS003', role: 'STUDENT' });
    expect(user?.email).toBe('22cs003@xyzcollege.edu.in');

    const me = await agent.get('/api/auth/me');
    expect(me.body.user.rollNumber).toBe('22CS003');
  });

  it('ignores a role sent by the client', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...free, role: 'OPERATOR' });
    expect(res.status).toBe(201);
    const stored = await prisma.user.findUnique({ where: { rollNumber: '22CS003' } });
    expect(stored?.role).toBe('STUDENT');
  });

  it('never stores the password itself', async () => {
    await request(app).post('/api/auth/signup').send(free);
    const stored = await prisma.user.findUnique({ where: { rollNumber: '22CS003' } });
    expect(stored?.passwordHash).not.toContain(free.password);
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$10\$/);
  });

  it('rejects a roll number that is not in the college records', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...free, rollNumber: '22CS099' });
    expect(res.status).toBe(422);
    expect(errorCode(res.body)).toBe('ROLL_NOT_FOUND');
  });

  it('rejects an email that belongs to a different roll number', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ ...free, email: '22cs001@xyzcollege.edu.in' });
    expect(res.status).toBe(422);
    expect(errorCode(res.body)).toBe('EMAIL_MISMATCH');
  });

  it('rejects a second account for the same roll number', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send({ rollNumber: '22CS001', email: '22cs001@xyzcollege.edu.in', password: 'longenough1' });
    expect(res.status).toBe(409);
    expect(errorCode(res.body)).toBe('ACCOUNT_EXISTS');
  });

  it('rejects a short password and a malformed roll number', async () => {
    const short = await request(app)
      .post('/api/auth/signup')
      .send({ ...free, password: 'short' });
    expect(short.status).toBe(400);
    const bad = await request(app)
      .post('/api/auth/signup')
      .send({ ...free, rollNumber: 'abc' });
    expect(bad.status).toBe(400);
    expect(await prisma.user.count({ where: { role: 'STUDENT' } })).toBe(2);
  });
});

describe('login, me and logout', () => {
  const creds = { email: '22cs001@xyzcollege.edu.in', password: PASSWORD };

  it('reports nobody signed in by default', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: null });
  });

  it('signs in with an HTTP-only, SameSite cookie', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send(creds);
    expect(res.status).toBe(200);
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/cp\.sid=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect((await agent.get('/api/auth/me')).body.user.name).toBe('Aarav Sharma');
  });

  it('accepts the email in any case', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ ...creds, email: ' 22CS001@XYZcollege.edu.in ' });
    expect(res.status).toBe(200);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ ...creds, password: 'nope-nope' });
    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@xyzcollege.edu.in', password: PASSWORD });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('issues a new session id at login', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send(creds);
    const first = String((await agent.post('/api/auth/login').send(creds)).headers['set-cookie']);
    const again = String((await agent.post('/api/auth/login').send(creds)).headers['set-cookie']);
    expect(first.split(';')[0]).not.toBe(again.split(';')[0]);
  });

  it('logs out', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send(creds);
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/auth/me')).body).toEqual({ user: null });
  });
});
