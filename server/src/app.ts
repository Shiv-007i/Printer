import express from 'express';
import { config } from './config.js';
import { errorHandler, notFound } from './middleware/errors.js';
import {
  OPERATOR_API,
  operatorSessionMiddleware,
  sessionMiddleware,
} from './middleware/session.js';
import { authRouter } from './modules/auth/routes.js';
import { healthRouter } from './modules/health/routes.js';
import { jobsRouter } from './modules/jobs/routes.js';
import { operatorRouter } from './modules/operator/routes.js';
import { quotesRouter } from './modules/orders/routes.js';
import { pricingRouter } from './modules/pricing/routes.js';
import { shopRouter } from './modules/shop/routes.js';
import { uploadsRouter } from './modules/uploads/routes.js';

/** Builds the app without listening, so tests can drive it directly. */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Behind the host's HTTPS proxy in production; needed for secure cookies and rate limits.
  if (config.NODE_ENV === 'production') app.set('trust proxy', 1);

  // Later: the payment webhook needs the raw body, so mount it above express.json().
  app.use(express.json({ limit: '100kb' }));
  // The operator site: its own session cookie, mounted before the student one so they never mix.
  app.use(OPERATOR_API, operatorSessionMiddleware, operatorRouter);
  app.use(sessionMiddleware);

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/shop', shopRouter);
  app.use('/api/pricing', pricingRouter);
  app.use('/api/uploads', uploadsRouter);
  app.use('/api/quotes', quotesRouter);
  app.use('/api/jobs', jobsRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
