import { loginSchema, signupSchema, type MeResponse, type PublicUser } from '@campusprint/shared';
import bcrypt from 'bcryptjs';
import { Router, type Request } from 'express';
import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit';
import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma.js';
import { loadUser, type AuthUser } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/errors.js';
import { SESSION_COOKIE } from '../../middleware/session.js';
import { parseBody } from '../../middleware/validate.js';
import { collegeIdentity } from './college-identity.js';

export const authRouter = Router();

const BCRYPT_COST = 10;
// Compared against when the email is unknown, so both cases take about as long.
export const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);

export const toPublic = (u: AuthUser): PublicUser => ({
  id: u.id,
  name: u.name,
  email: u.email,
  rollNumber: u.rollNumber,
  role: u.role,
});

/** New session id on every login, so an old cookie can never be promoted (session fixation). */
export async function startSession(req: Request, userId: string) {
  await new Promise<void>((resolve, reject) =>
    req.session.regenerate((err) => (err ? reject(err) : resolve())),
  );
  req.session.userId = userId;
  await new Promise<void>((resolve, reject) =>
    req.session.save((err) => (err ? reject(err) : resolve())),
  );
}

const loginLimit = {
  windowMs: 15 * 60 * 1000,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: () => {
    throw new HttpError(
      429,
      'TOO_MANY_ATTEMPTS',
      'Too many login attempts. Wait a few minutes and try again.',
    );
  },
} satisfies Partial<Options>;

/**
 * Failed logins are limited per account, not only per address: a whole class on one Wi-Fi shares an
 * address, and logins count until they succeed, so ten students at once locked everyone out. The
 * wider limit still stops someone trying one password on many accounts.
 */
export const loginLimiter = [
  rateLimit({ ...loginLimit, limit: 100 }),
  rateLimit({
    ...loginLimit,
    limit: 10,
    keyGenerator: (req) => {
      const email = (req.body as { email?: unknown } | undefined)?.email;
      return `${ipKeyGenerator(req.ip ?? '')}|${String(email).trim().toLowerCase()}`;
    },
  }),
];

authRouter.post('/signup', async (req, res) => {
  const input = parseBody(signupSchema, req);

  const verified = await collegeIdentity.verifyStudent(input);
  if (!verified.ok) {
    throw verified.reason === 'NOT_FOUND'
      ? new HttpError(422, 'ROLL_NOT_FOUND', "This roll number isn't in the college records.")
      : new HttpError(
          422,
          'EMAIL_MISMATCH',
          "This email doesn't match the college records for that roll number.",
        );
  }

  let user: AuthUser;
  try {
    user = await prisma.user.create({
      data: {
        name: verified.name,
        email: input.email,
        rollNumber: input.rollNumber,
        role: 'STUDENT', // never from the client
        passwordHash: await bcrypt.hash(input.password, BCRYPT_COST),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new HttpError(
        409,
        'ACCOUNT_EXISTS',
        'This roll number already has an account. Log in instead.',
      );
    }
    throw error;
  }

  await startSession(req, user.id);
  res.status(201).json({ user: toPublic(user) } satisfies MeResponse);
});

authRouter.post('/login', ...loginLimiter, async (req, res) => {
  const input = parseBody(loginSchema, req);
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', 'That email and password don\u2019t match.');
  }
  // Shop staff use the operator site, which has its own sign-in.
  if (user.role !== 'STUDENT') {
    throw new HttpError(
      403,
      'WRONG_SITE',
      'This is the student site. Shop staff sign in on the operator site.',
    );
  }
  await startSession(req, user.id);
  res.json({ user: toPublic(user) } satisfies MeResponse);
});

authRouter.post('/logout', async (req, res) => {
  await new Promise<void>((resolve, reject) =>
    req.session.destroy((err) => (err ? reject(err) : resolve())),
  );
  res.clearCookie(SESSION_COOKIE);
  res.status(204).end();
});

/** Who is signed in. Signed out is a normal answer here, not an error. */
authRouter.get('/me', async (req, res) => {
  const found = await loadUser(req);
  const user = found?.role === 'STUDENT' ? found : null;
  res.json({ user: user ? toPublic(user) : null } satisfies MeResponse);
});
