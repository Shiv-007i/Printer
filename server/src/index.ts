import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { parseConfig } from './config.js';

// One .env at the repo root serves every workspace. Hosts that set real env vars have no file.
const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const config = parseConfig(process.env);

const server = createApp().listen(config.PORT, (error) => {
  if (error) throw error;
  // The real port, not API_BASE_URL: a PORT set by the shell overrides .env.
  console.log(`API listening on port ${config.PORT}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
