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

export const sessionMiddleware = session({
  name: SESSION_COOKIE,
  store: new PgStore({ pool: sessionPool, tableName: 'session', createTableIfMissing: false }),
  secret: config.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    // Lax keeps the cookie off cross-site POSTs, which covers CSRF for this JSON API.
    sameSite: 'lax',
    secure: config.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },
});
