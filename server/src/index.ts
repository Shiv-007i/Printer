import './load-env.js';
import { createApp } from './app.js';
import { config } from './config.js';

const server = createApp().listen(config.PORT, (error) => {
  if (error) throw error;
  // The real port, not API_BASE_URL: a PORT set by the shell overrides .env.
  console.log(`API listening on port ${config.PORT}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
