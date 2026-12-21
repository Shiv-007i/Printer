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

## Demo scope (agreed 2026-12-21; overrides README where they differ)

The first demo is for teachers, before any payment or shop-staff features exist.

- **College:** "XYZ College". The mock college directory has 80 fake students in four departments. Logins are the roll number at `xyzcollege.edu.in`, e.g. `22cs014@xyzcollege.edu.in`. No email is ever sent to these addresses.
- **Accounts:** 70 students have ready accounts with the shared demo password `student123`. The other 10 are only in the directory, so sign-up can be shown live. Sign-up takes the student's name from the directory and doesn't ask for it.
- **No operator role yet.** `OPERATOR` stays in the role enum for later, but no staff account, screens or routes exist.
- **No payment yet.** Fake prices are shown, and "Confirm order" puts the job straight into the queue. The exactly-once rule moves from payment to order confirmation: one job per quote, enforced by a unique constraint. The payment and webhook tables are left out until payment is added.
- **One virtual printer: HP Laser 108w (4ZB80A).** It's a B&W-only printer. The spec has no auto-duplex, so orders are B&W, single-sided only for now. Figures from HP and retailer specs:
  - 20 ppm on A4.
  - First page out in about 8.3 s; not modelled, by choice.
  - 150-sheet input tray.
  - Manual duplex only.
- **The virtual printer runs the queue itself:** Queued → Printing → Ready. It prints at the real speed, with a demo-speed switch to run faster. When the 150-sheet tray runs out it stops for about 8 s while paper is reloaded, and ETAs include those reloads. Per-job handling time is 0 because there is no staff yet.
- **Students mark their own job "Collected"** from their job page.
- **Passwords use `bcryptjs`** (pure JS) instead of native `bcrypt`. It needs no compiler on Windows or the deploy host, and the hashes are the same format.

### Revised phase plan

1. Database, the 80-student directory, sign-up, login and roles; the student home.
2. Upload and print preview (B&W, single-sided).
3. Price, ETA and "Confirm order", which puts the job in the queue with `queue_seq`.
4. The virtual printer: simulation worker, live updates (SSE), job tracking page, "Collected" button, demo speed.
5. Cleanup and polish. 6. Deploy.

Later, after the demo: payments, the operator dashboard, colour, double-sided.

## Phase 1

- **The dev server uses `node --watch --import tsx`, not `tsx watch`.** Under `concurrently` on Windows, `tsx watch` hung while loading the Prisma client, with no error. Node's own watcher does the same job without that problem.
- **`queue_sequence` has no column default.** The code calls `nextval('queue_seq')` inside the transaction that creates the job. With the sequence as a column default, Prisma misread it, and the next migration would have dropped `queue_seq`. Job references (`CP-0001`) do come from a column default on their own sequence, `job_ref_seq`.
- **Tests and setup use `prisma migrate deploy`.** `migrate dev` stalled after applying the first migration in this environment, so use it only when creating new migrations.
- **`GET /api/auth/me` returns `{ user: null }` when signed out**, not 401. Being signed out is a normal answer there.
- **CSRF:** the session cookie is `SameSite=Lax` and the API only accepts JSON bodies, so another site can't post forms to it with a student's session.

## Phase 2 — Upload and preview

- **`GET /api/pricing` comes in now** (public, read-only) so the preview can show a price estimate. The client's figure is for display only; the server recalculates the price itself when an order is confirmed in Phase 3.
- **Shop status includes `limits`** (`maxUploadMb`, `maxPdfPages`, `maxCopies`), so the browser's pre-checks match the server's settings instead of hard-coding them.
- **Page ranges keep the order written and reject repeats** ("Page 3 is listed more than once.") rather than quietly merging them. The same parser (`shared/src/print.ts`) runs in the browser and on the server.
- **An empty "Choose pages" box means all pages** until something is typed, so picking that option doesn't flash an error.
- **An expired or missing upload file returns 410 `FILE_GONE`.** Another student's upload returns 404, the same as one that doesn't exist.
- **Password-protected PDFs** are detected with pdf-lib's `isEncrypted` after loading with `ignoreEncryption`, because its `EncryptedPDFError` can't be matched with `instanceof`.
- **The preview is greyscale** (a CSS filter on the canvas) because the HP Laser 108w prints black & white only. Colour and double-sided controls are left out rather than shown disabled.
- **The sample PDFs** in `server/prisma/sample-pdfs/` are generated fake coursework, not real student files.
