import express from 'express';
import { errorHandler, notFound } from './middleware/errors.js';
import { healthRouter } from './modules/health/routes.js';

/** Builds the app without listening, so tests can drive it directly. */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // Phase 4: the payment webhook needs the raw body, so mount it above express.json().
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
