import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

/**
 * Two separate sites from one codebase: the student site (index.html, port 5173) and the shop
 * operator site (operator.html, port 5174, `--mode operator`). Each build holds only its own app.
 */
const operatorPages = (): Plugin => ({
  name: 'operator-pages',
  configureServer(server) {
    // Every page of the operator dev server is the operator app.
    server.middlewares.use((req, _res, next) => {
      if (req.headers.accept?.includes('text/html')) req.url = '/operator.html';
      next();
    });
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, repoRoot, '');
  const api = env.API_BASE_URL || 'http://localhost:5000';
  const operator = mode === 'operator';
  return {
    plugins: [react(), tailwindcss(), ...(operator ? [operatorPages()] : [])],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: operator ? 5174 : 5173,
      strictPort: true,
      // Same origin in the browser, so session cookies work without CORS.
      proxy: { '/api': api, '/mock-gateway': api },
    },
    build: {
      outDir: operator ? 'dist/operator' : 'dist/student',
      emptyOutDir: true,
      rollupOptions: { input: operator ? 'operator.html' : 'index.html' },
    },
  };
});
