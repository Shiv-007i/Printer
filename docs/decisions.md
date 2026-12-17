# Decisions

Choices that fill a gap in, or depart from, the spec in `README.md`.

## Phase 0

- **TypeScript 6.0, not 7.** `typescript-eslint` only supports versions below 6.1.
- **Prisma 7 (stable) for Phase 1.** npm's `latest` tag currently points at an 8.0 release candidate.
- **PostgreSQL 17**, in two containers. Ports are bound to `127.0.0.1`, so the demo databases can't be reached from the college network. The test database lives in memory and is empty after a restart.
- **`shared/` is used as TypeScript source**, with no build step. Vite and `tsx` both compile it directly. Revisit in Phase 7 if the production image needs plain JavaScript.
- **One `.env` at the repo root**, read with Node's built-in `process.loadEnvFile`, so `dotenv` isn't needed.
- **The server refuses to start in production with placeholder secrets** from `.env.example`.
- **Vite proxies `/api` and `/mock-gateway`** to the server, so the browser sees one origin and session cookies work without CORS.
- **`.mcp.json` holds the Playwright, shadcn and Context7 servers.** The commands use `cmd /c`, which is Windows-only.
- **`cn` package** replaces `clsx` + `tailwind-merge`. It is published by shadcn and is what the shadcn CLI now generates.
- **Light theme only for now.** Dark mode is optional in README §5.0.
- **Accent colour:** printer's magenta, on navy ink and pale carbon-copy blue. Typeface: Schibsted Grotesk, self-hosted.
