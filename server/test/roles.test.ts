import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { requireAuth, requireRole } from '../src/middleware/auth.js';
import { errorHandler } from '../src/middleware/errors.js';
import { sessionMiddleware } from '../src/middleware/session.js';
import { authRouter } from '../src/modules/auth/routes.js';
import { PASSWORD, resetDb, seedBasics } from './helpers/db.js';

// No operator routes exist yet (see docs/decisions.md), so a stand-in route checks the guards.
const app = express();
app.use(express.json());
app.use(sessionMiddleware);
app.use('/api/auth', authRouter);
app.get('/student-only', requireAuth, requireRole('STUDENT'), (req, res) => {
  res.json({ name: req.user?.name });
});
app.get('/operator-only', requireAuth, requireRole('OPERATOR'), (_req, res) => {
  res.json({ ok: true });
});
app.use(errorHandler);

async function signedIn(email: string) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email, password: PASSWORD });
  return agent;
}

beforeEach(async () => {
  await resetDb();
  await seedBasics();
});

describe('route guards', () => {
  it('answers 401 when signed out', async () => {
    const res = await request(app).get('/student-only');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('lets a student reach student routes', async () => {
    const agent = await signedIn('22cs001@xyzcollege.edu.in');
    const res = await agent.get('/student-only');
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Aarav Sharma');
  });

  it('answers 403 when a student calls an operator route', async () => {
    const agent = await signedIn('22cs001@xyzcollege.edu.in');
    const res = await agent.get('/operator-only');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('reads the role from the database on every request', async () => {
    const agent = await signedIn('22cs001@xyzcollege.edu.in');
    await prisma.user.update({
      where: { email: '22cs001@xyzcollege.edu.in' },
      data: { role: 'OPERATOR' },
    });
    expect((await agent.get('/operator-only')).status).toBe(200);
    expect((await agent.get('/student-only')).status).toBe(403);
  });

  it('signs out a session whose user no longer exists', async () => {
    const agent = await signedIn('22cs002@xyzcollege.edu.in');
    await prisma.user.delete({ where: { email: '22cs002@xyzcollege.edu.in' } });
    expect((await agent.get('/student-only')).status).toBe(401);
  });
});

describe('login rate limit', () => {
  it('blocks after 10 failed attempts, even with the right password', async () => {
    const limited = createApp();
    const bad = { email: '22cs001@xyzcollege.edu.in', password: 'wrong-password' };
    for (let i = 0; i < 10; i++) {
      expect((await request(limited).post('/api/auth/login').send(bad)).status).toBe(401);
    }
    const blocked = await request(limited)
      .post('/api/auth/login')
      .send({ ...bad, password: PASSWORD });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('TOO_MANY_ATTEMPTS');

    // A classmate on the same Wi-Fi isn't locked out by it.
    const classmate = await request(limited)
      .post('/api/auth/login')
      .send({ email: '22cs002@xyzcollege.edu.in', password: PASSWORD });
    expect(classmate.status).toBe(200);
  });
});
