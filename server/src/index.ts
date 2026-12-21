import './load-env.js';
import { createApp } from './app.js';
import { config } from './config.js';
import { startPrinterWorker } from './modules/printing/worker.js';

const server = createApp().listen(config.PORT, (error) => {
  if (error) throw error;
  // The real port, not API_BASE_URL: a PORT set by the shell overrides .env.
  console.log(`API listening on port ${config.PORT}`);
});

// The virtual printers run in the same process as the API for the demo.
const stopPrinters = startPrinterWorker();

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    stopPrinters();
    server.close(() => process.exit(0));
  });
}
