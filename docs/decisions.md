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
- **An order can hold several PDFs** (added 2026-12-21; the spec has one PDF per job). Students build a basket of up to 10 PDFs (`MAX_ORDER_FILES`), each with its own copies and pages, then confirm once. It is one order: one total price, one pickup token, one place in the queue, printed back to back on one printer. The minimum charge applies once per order, not per PDF (`calculateOrderPrice`). Until Phase 3 the basket lives only in the browser tab (sessionStorage, tied to the student and cleared on log out); it is only the student's choices, and Phase 3 will make the server check every PDF and price the order again. Phase 3 needs a quote with one line per PDF, and a job with its files in order.
- **Three virtual printers share one queue** (changed 2026-12-21; this was one HP before). All are A4 black & white, and orders are B&W, single-sided only for now. First-page-out time (about 8 s on each) isn't modelled, by choice.

  |                                      | Speed  | Tray | Double-sided             | Source                                           |
  | ------------------------------------ | ------ | ---- | ------------------------ | ------------------------------------------------ |
  | Printer 1: HP Laser 108w (4ZB80A)    | 20 ppm | 150  | manual only              | HP and retailer specs                            |
  | Printer 2: Brother HL-L2440DW        | 30 ppm | 250  | automatic (not used yet) | retailer listings; Brother's own sheet not found |
  | Printer 3: Canon imageCLASS LBP6030W | 19 ppm | 150  | no                       | Canon Asia spec page                             |

- **Jobs go to whichever printer is free.** A job is queued with no printer (`print_jobs.printer_id` is empty). When a printer comes free it takes the queued job with the lowest `queue_seq`. If several are free at once, the fastest takes it first (Brother, then HP, then Canon). The queue order stays global, so nobody is overtaken because they landed on a slower printer, and ETAs (Phase 3) simulate this same rule. Students don't choose a printer.
- **Printers have a fixed `code`** (e.g. `brother-hl-l2440dw`) so the seed updates them in place. A printer with job history can't be deleted (`ON DELETE RESTRICT`).
- **Shop status lists the printers by name and model only**, never their internal ids.
- **The virtual printers run the queue themselves:** Queued → Printing → Ready. Each prints at its real speed, with a demo-speed switch to run faster. When a printer's tray runs out it stops for about 8 s while paper is reloaded, and ETAs include those reloads. Per-job handling time is 0 because there is no staff yet.
- **Students mark their own job "Collected"** from their job page.
- **Passwords use `bcryptjs`** (pure JS) instead of native `bcrypt`. It needs no compiler on Windows or the deploy host, and the hashes are the same format.

### Revised phase plan

1. Database, the 80-student directory, sign-up, login and roles; the student home.
2. Upload and print preview (B&W, single-sided).
3. Price, ETA and "Confirm order", which puts the job in the queue with `queue_seq`.
4. The virtual printers: simulation worker, live updates (SSE), job tracking page, "Collected" button, demo speed.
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
- **The preview is greyscale** (a CSS filter on the canvas) because all the shop printers are black & white only. Colour and double-sided controls are left out rather than shown disabled.
- **The test PDFs** in `test-pdfs/` are generated fake coursework, not real student files.

## Phases 3 and 4 — Ordering and the virtual printers (built together, 2026-12-21)

The student asked to see the whole flow working end to end, so ordering and printing were built in one step.

- **One order, several PDFs.** A quote has one line per PDF (`quote_items`) and becomes one job, with one price, one token and one place in the queue. The minimum charge applies once per order.
- **"Confirm order" puts the job in the queue exactly once.** In one transaction it marks the PDFs as used, takes `nextval('queue_seq')`, and creates the job. `print_jobs.quote_id` is unique, so a double tap, a retry or a second tab gets the same job back. A second quote for an already ordered PDF is refused (410).
- **"Payment done" is a pop-up only.** It appears after the order is confirmed and says clearly that no money was taken. The server never sees a payment; real payments come after the demo.
- **Students may choose a printer** ("First free printer" or a specific one). A job for a chosen printer waits for that printer even if another is free. The review page shows the estimated wait and jobs ahead for each choice.
- **Small paper trays for the demo:** HP 20, Brother 25, Canon 15 sheets (the real trays hold 150, 250 and 150), so the 8-second paper reload happens often enough to see. While a printer reloads, its job shows "Out of paper: loading more" with a countdown.
- **Demo speed (real time, 5×, 20×)** speeds up printing and reloads. With no shop-staff role yet, any signed-in student may change it. It changes timing only, never prices or queue order.
- **The virtual printers run in the API process** (`server/src/modules/printing/worker.ts`, every 250 ms), started from `index.ts` and not `createApp`, so tests drive them by calling `tick()` directly.
- **Live updates use polling for now** (the job page every second while queued or printing), instead of SSE. It's simpler and fast enough for the demo.
- **The pickup token is 6 random characters** (`K7P-3QX`) from an alphabet without look-alike characters, made with `crypto.randomInt`.

## The operator site (2026-12-21)

The student asked for the shop-staff side now, as a separate website, in sync with the student site. Agreed in an interview:

- **Two separate sites, one API and one database.** The student site and the operator site are separate apps with their own links (dev: `localhost:5173` and `localhost:5174`; Docker: ports 8080 and 8081). Both call the same API, so the printers and queue are the same on both. Each nginx passes through only its own API (`/api/operator/*` for operators, the rest for students).
- **Separate sign-ins.** The operator API is mounted at `/api/operator` with its own session cookie (`cp.op`, path `/api/operator`). A student can't sign in on the operator site and an operator can't sign in on the student site (403 `WRONG_SITE`). Two fake operator accounts are seeded (`operator1@…`, `operator2@…`, password `operator123`).
- **Paper is refilled by the operator, not automatically.** At 0 sheets a printer stops and waits. The operator taps Refill, which takes 8 s. Paper is "low" at a quarter of the tray; the operator board warns, and flashes a banner when a printer is empty.
- **Rescue: a stuck printer hands its work on.** If a printer stays out of paper for 30 s (at demo speed 1) or the operator closes it, its current job goes back to the queue (keeping its place at the front and the sheets already printed) and orders waiting for it may go to any printer. The next free printer finishes the job. The student is told why, and where each part was printed; the operator board shows "15 on Printer 3 + 3 on Printer 2" so the counter can put the order together.
- **Operator controls:** refill, open/close each printer, open/close the shop, demo speed. Handing prints over at the counter stays a real-world step for now; students still tap "Collected".
- **Printer choice shows "Free now / free in N min" and a "Ready by" clock time** for each printer. A closed printer can't be chosen.
- **Docker for the demo:** `docker compose --profile app up -d --build` builds the API, the two nginx sites and their own database (separate from the dev one, so two virtual-printer loops never share a database). Cookies are not HTTPS-only there (`COOKIE_SECURE=false`) because it runs over plain http on the local network; a public deploy must use HTTPS.

## Hosting the demo from the laptop

- **Free hosting = this laptop + Cloudflare quick tunnels**, chosen by the user for showing friends and a teacher. Vercel can't run the always-on printer worker or keep uploaded PDFs; Railway's free credit isn't enough to promise it stays up. `npm run share` starts Docker, the app and two `cloudflared` containers (profile `share`) and prints a public https link for each site. Quick-tunnel links change whenever the link containers start over, and Cloudflare offers no uptime promise for them.
- **The college Wi-Fi blocks tunnels** (TLS resets to Cloudflare's tunnel service, ngrok, pinggy and Tailscale). There the script prints the same-Wi-Fi links (`http://<laptop IP>:8080` / `:8081`) and says to use another network for public links.
- **Each visitor keeps their own login-attempt limit:** nginx takes the visitor's address from Cloudflare's `CF-Connecting-IP` (trusted only from Docker's networks) and passes it to the API, so everyone coming through the tunnel doesn't share one limit.
- Cookies stay `COOKIE_SECURE=false` because the same containers also serve plain http on the local network. The public link is still HTTPS end to end between visitor and Cloudflare. A real deploy (Phase 7) uses HTTPS-only cookies.

## Landing page upgrade

- **One idea: a page goes through a 3D printer as you scroll**, in four parts (page, preview, printing, token). Asked for by the user, with Campus-Complain, 3D-Engine and the Awwwards winners as references. The method (a fixed picture behind an ordinary scrolling page) comes from 3D-Engine's guide; the rising titles and unrolling lists come from Campus-Complain. The code is our own: the engine's `stage.js` never shuts down, which a React app needs.
- **New dependency: `three`** (README §3 didn't list it). It loads on demand, only for signed-out visitors on the landing page.
- **Without WebGL** the page still works and shows the HTML pickup slip. With "reduce motion" the picture stands still and changes in steps.
- The working screens (upload, preview, checkout, counter) keep their layout. Only titles and lists got a short entrance.

## Fixes from the pre-showcase test (29 Dec 2026)

- **Failed logins are limited per account (10 in 15 min), with a wider limit of 100 per address.** A class on one Wi-Fi shares an address, and logins count until they succeed, so 12 students logging in together were refused.
- **React Query runs with `networkMode: 'always'`**, because the site is often served from the same laptop or Wi-Fi with no internet.
- **pdf.js uses its legacy build**, so the preview works on older phones.
- The checkout lists printers by name, like the counter. Times on other days show the date.
