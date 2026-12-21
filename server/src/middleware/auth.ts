import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Role } from '../generated/prisma/enums.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from './errors.js';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  rollNumber: string | null;
  role: Role;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

const userSelect = { id: true, name: true, email: true, rollNumber: true, role: true } as const;

/** Loads the signed-in user from the database, so role is never taken from the client. */
export async function loadUser(req: Request): Promise<AuthUser | null> {
  const userId = req.session.userId;
  if (!userId) return null;
  return prisma.user.findUnique({ where: { id: userId }, select: userSelect });
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const user = await loadUser(req);
  if (!user) throw new HttpError(401, 'UNAUTHENTICATED', 'Log in to continue.');
  req.user = user;
  next();
};

/** Use after requireAuth. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new HttpError(403, 'FORBIDDEN', "You don't have access to this.");
    }
    next();
  };
}
