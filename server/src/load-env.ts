import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Imported first, so every module after it sees the root .env.
// Hosts that set real environment variables have no file; set values win over the file.
const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);
