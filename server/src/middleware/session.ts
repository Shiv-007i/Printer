import connectPgSimple from 'connect-pg-simple';
import session from 'express-session';
import pg from 'pg';
import { config } from '../config.js';

declare module 'express-session' {
  interface SessionData {
    userId: string;
  }
}

/** Sessions live in Postgres so they survive restarts. Only the user id is stored. */
export const sessionPool = new pg.Pool({ connectionString: config.DATABASE_URL, max: 5 });
const PgStore = connectPgSimple(session);

export const SESSION_COOKIE = 'cp.sid';
/**
 * The operator site has its own cookie, scoped to its API, so a student and an operator can be
 * signed in on the same computer and one sign-in never carries over to the other site.
 */
export const OPERATOR_COOKIE = 'cp.op';
export const OPERATOR_API = '/api/operator';

const makeSession = (name: string, path: string) =>
  session({
    name,
    store: new PgStore({ pool: sessionPool, tableName: 'session', createTableIfMissing: false }),
    secret: config.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      // Lax keeps the cookie off cross-site POSTs, which covers CSRF for this JSON API.
      sameSite: 'lax',
      secure: config.COOKIE_SECURE ?? config.NODE_ENV === 'production',
      path,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  });

export const sessionMiddleware = makeSession(SESSION_COOKIE, '/');
export const operatorSessionMiddleware = makeSession(OPERATOR_COOKIE, OPERATOR_API);
