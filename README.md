# CampusPrint — College Print Queue & Ordering Platform

> **Project specification and build guide for Claude Code.**
> This file is the single source of truth for the project. Read it fully before writing any code.
>
> **Project type:** Full-stack web app (college portfolio project, non-commercial)
> **Status:** In progress. **The first demo narrows this spec**: no payment, no operator yet, and three virtual printers (HP, Brother, Canon). See “Demo scope” in `docs/decisions.md`, which wins where the two differ.

---

## 1. The story (why this exists)

At our college print shop, every student rushes in during the same lunch break (**12:20 PM – 1:10 PM**). The shop turns into a "fish market": long lines, shouting, people missing lunch, and nobody knows how long they'll wait.

**CampusPrint lets a student order a print from class, pay online, get a pickup token, and collect the print later, whenever they're free** (between classes, after college). The order is spread across the day instead of crammed into one break.

**One-sentence summary:**
A web app where students upload a PDF, choose print settings, pay, and get a secure pickup token and a live queue status, while the shop operator works through a simple FIFO dashboard.

### 1.1 What this project is (and isn't)

- It **is** a **demo to show the college**, and a portfolio project. If the college approves it, it will be developed further (real college login, real payments, maybe a mobile app). So it must look polished, work end to end, and be built so the real pieces can be plugged in later without a rewrite.
- It is **not** collecting real money. Payment is a **fake (mock) payment page** built into the app. A real gateway will be added only after approval, behind the same adapter interface.
- Login is a **stand-in for the college's student database**: sign-up only works for roll numbers in a seeded "mock college directory" (see §4.4). Later this becomes a real college verification adapter.
- **API-first:** the frontend only talks to the backend through the documented JSON API, so a future mobile app can reuse the same backend.
- It does **not** control the printer. The operator downloads the final PDF and prints it manually.
- Stapling is out of scope: students staple themselves at the machine outside the shop. Binding or other extras are future work.

### 1.2 Core product rule

> **A job enters the real queue only when the server has verified its payment.**

Uploading, getting a quote, opening checkout, or returning from a payment page does **not** reserve a place. This stops someone who's still deciding from blocking people who have already paid.

---

## 2. MVP scope

### 2.1 In scope (build these)

1. **Accounts and roles:** students and operators. Email + password login, session cookies. Student sign-up is checked against the mock college directory.
2. **PDF upload:** validated, private storage.
3. **Print preview:** the student sees **how the print will come out**: every page, in B&W (greyscale) or colour, and paired as front/back sheets when double-sided. No editing of the PDF.
4. **Print settings (simple):** copies, B&W / colour, single / double-sided, and an optional simple page range (default: all pages).
5. **Server-side quote:** price from configurable rates, plus a provisional "jobs ahead / approximate wait" estimate.
6. **Fake payment:** a built-in mock payment page behind a payment adapter interface. It still goes through the proper flow: signed webhook, server verification, idempotent, so swapping in a real gateway later is a small change.
7. **Queue entry:** atomic, exactly once, FIFO by a monotonic queue sequence.
8. **Pickup token:** cryptographically random, shown large on the student's phone.
9. **Student tracking:** queue position, status, rough ETA, live updates.
10. **Operator dashboard:** "next job" card, download the final PDF, mark Printing → Ready → Collected (with token check), Hold / Fail with a reason.
11. **Shop open/closed and printer pause.** The operator can pause the queue.
12. **File cleanup:** staged files expire; final files are deleted after collection plus a retention window.
13. **Audit log** of status changes and operator actions.
14. **Tests** for the important rules (see §14).
15. **Seed data and demo accounts** so the college can try the demo.
16. **A polished, modern, mobile-first design** (see §5.0). This is a demo to impress the college, so looks matter.

### 2.2 Out of scope for now (future work, §19)

Page editor (reorder/rotate/delete pages), real payment gateway, real college database login, binding and extras, scheduled pickup slots, multiple printers, SMS/WhatsApp/email notifications, refunds, mobile app, printer automation, admin UI (configuration goes through seed/env for now).

### 2.3 Known simplifications (state these honestly in the final README)

- **Walk-in customers are not modelled.** In real life, the operator also serves people at the counter, so the ETA is only a rough estimate.
- The ETA uses configured averages, not real printer feedback.
- Payments are fake (mock gateway only).
- College identity is simulated with a seeded directory table.

---

## 3. Tech stack

This stack is **decided**. Don't swap it without a strong reason recorded in `docs/decisions.md`.

| Layer | Choice | Notes |
|---|---|---|
| Monorepo | npm workspaces: `client/`, `server/`, `shared/` | One `npm install` at the root |
| Language | TypeScript everywhere | `strict: true` |
| Frontend | React + Vite | React Router |
| Styling | Tailwind CSS + shadcn/ui components | Mobile-first; customise the theme so it doesn't look like the default template |
| Icons / motion | lucide-react, Framer Motion (sparingly) | Subtle transitions only |
| Data fetching | TanStack Query | Refetch on reconnect |
| PDF preview | `pdfjs-dist` | Render thumbnails / pages |
| Backend | Node.js + Express | |
| Validation | Zod (schemas shared via `shared/`) | Validate every request body/query |
| Database | PostgreSQL | Run locally via Docker Compose |
| ORM | Prisma | Migrations + seed |
| PDF processing | `pdf-lib` | Validate, count pages, build the final PDF |
| Auth | `express-session` + Postgres session store, `bcrypt` | HTTP-only, SameSite cookies |
| Live updates | Server-Sent Events (SSE) | With polling fallback |
| Tests | Vitest + Supertest | Against a test Postgres database |
| Lint/format | ESLint + Prettier | |

Before adding a dependency, check what's already installed. Use current stable versions. Don't add libraries that aren't needed.

---

## 4. Users and roles

### 4.1 Student
- Sign up with name, email, password, and **roll number** (an identifier only, never a secret). The roll number must exist in the mock college directory (§4.4) and not already have an account.
- Upload a PDF, choose settings, see price and provisional estimate, pay.
- See the pickup token, queue position, status and ETA.
- See their current and past jobs.
- Cancel a job **only while it is still `QUEUED`** (marked cancelled; refund is "manual" in the demo).

### 4.2 Operator
- Log in with a staff account (created by seed or script; no public sign-up for operators).
- See the live FIFO queue and the current job.
- Download the final print-ready PDF.
- Mark jobs `PRINTING`, `READY`, `COLLECTED` (after verifying the token), `ON_HOLD`, `FAILED` (with a reason).
- Open/close the shop and pause/resume the printer.
- Sees roll number and name only; no other student data.

### 4.3 Roles are enforced on the server
Every API route checks the session and role. Hiding pages in the frontend is just cosmetic. A student must never be able to call operator endpoints or see another student's file, quote, payment, or job.

### 4.4 College identity (stand-in for the real college database)
- Interface `CollegeIdentityProvider` in `server/src/modules/auth/college-identity.ts`:
  ```ts
  interface CollegeIdentityProvider {
    verifyStudent(input: { rollNumber: string; email: string }):
      Promise<{ ok: true; name: string; department?: string } | { ok: false; reason: 'NOT_FOUND' | 'MISMATCH' }>;
  }
  ```
- MVP implementation `MockDirectoryProvider` reads a `CollegeDirectory` table seeded with ~20 fake students (roll number, name, college email, department).
- Sign-up calls `verifyStudent`; a mismatch or an unknown roll number gives a clear message ("This roll number isn't in the college records").
- Later, a real provider (college API, LDAP, or Google sign-in restricted to the college domain) replaces it without touching the rest of the app.

---

## 5. Student screens

### 5.0 Design direction
- It should feel like a **modern, trustworthy campus app**, not a generic admin template: a clear identity (name, a small logo mark, one strong accent colour), good typography, generous spacing, soft shadows, rounded cards.
- **Mobile-first:** most students will order from their phone in class. Design at 375 px wide first, then scale up.
- Landing/home page has a short, friendly hero ("Skip the lunch-break rush. Print from class.") plus live shop status, then the upload box.
- The **pickup token screen** is the hero moment: big token, clear status, a progress stepper (Paid → In queue → Printing → Ready → Collected).
- Use skeleton loaders, friendly empty states, toasts for actions, and a light/dark mode if it's cheap to add.
- Operator dashboard: same brand, but denser and built for speed (§6).
- Use the `frontend-design` skill if it's installed, and check every screen in a real browser (Playwright MCP) at phone and desktop sizes before calling a phase done.

### 5.1 Home / Upload (`/`)
- Shop status banner: **Open / Closed / Paused**, and "N jobs in queue".
- Big drag-and-drop area plus a file picker (works on phones).
- Limits shown: "PDF only, max 25 MB, max 300 pages" (configurable).
- Link to the pricing table.

### 5.2 Print preview & settings (`/new/:uploadId`)
**No PDF editing.** The goal is that the student sees exactly how the print will come out, then picks a few simple settings.

- **Preview** (pdf.js): a scrollable list of page thumbnails plus a larger view of the selected page.
  - **B&W selected:** the preview shows the pages in greyscale (CSS `filter: grayscale(1)` on the rendered canvas is fine), with a small "Printed in black & white" label.
  - **Double-sided selected:** pages are shown grouped as sheets ("Sheet 1: page 1 front / page 2 back"). With an odd page count, the last sheet shows a blank back.
  - Pages excluded by the page range are dimmed with a "Not printed" badge.
- **Settings:**
  - Copies (1–50, configurable max) with − / + buttons.
  - Colour: B&W / Colour (hidden if the printer has no colour).
  - Sides: Single / Double (hidden if no duplex).
  - Pages: **All** (default) or a simple range like `1-3,5`. Validated on the server too.
- **Summary bar** (sticky at the bottom on mobile): pages × copies, sheets, live price estimate, "Continue" button.
- **Preview correctness:** the final PDF is built on the server from the same page list, so the preview always matches what's printed.

### 5.3 Quote (`/quote/:quoteId`)
- Filename (escape it before display), pages, copies, mode, sides, sheets.
- Price breakdown and total in ₹.
- Provisional estimate, with this message, worded clearly:
  > **Estimated wait: about 12–18 minutes (4 jobs ahead).** This is only an estimate and does **not** reserve your place. You get your queue position once your payment is confirmed.
- Quote expiry countdown (default 15 minutes).
- "Pay ₹X" button.

### 5.4 Payment (`/pay/:quoteId`)
- The server creates the payment order with the **server-calculated amount**.
- Opens the mock checkout page (styled to look like a clean UPI checkout, clearly labelled **"Demo payment — no real money"**).
- On return, show **"Verifying payment…"** and poll `/api/payments/:id/status` until the backend says `PAID` / `FAILED`, or a timeout (then "Still pending — we'll update this page automatically").
- On failure: "Payment failed. Try again" (reuses the same quote if it's still valid).

### 5.5 Job tracking (`/jobs/:jobId`)
- **Large pickup token**, easy to read on a phone, with a copy button. Format like `K7P-3QX`.
- Status pill (text + icon, never colour alone): Queued · Printing · Ready for pickup · Collected · On hold · Failed · Cancelled.
- Queue position ("3rd in line" or "Printing now"), ETA range.
- Job reference (non-secret, e.g. `CP-0142`), settings, amount, payment reference.
- Instruction: "Show this token at the counter to collect your print."
- Updates live via SSE; refetches on page load and reconnect.

### 5.6 My jobs (`/jobs`)
- Active jobs first, then history. Status, date, pages, price, link.

---

## 6. Operator dashboard (`/operator`)

Design for speed during the lunch rush: big text, big buttons, few clicks.

- **Header:** shop Open/Closed toggle, printer Pause/Resume, queue count.
- **"Now printing" card** (if any): job ref, student name and roll no., pages × copies, mode, sides, elapsed time, **Mark Ready** button.
- **"Next up" card:** the same details plus a big **Download PDF** button and **Start Printing**.
- **Queue list:** position, job ref, roll no., pages/copies/mode/sides, paid ✓, entered-queue time, estimated duration.
- **Ready shelf:** jobs waiting for pickup, sorted by job ref.
- **Collect:** a token input → shows the matching job → **Confirm collected**. Wrong tokens show a generic "No ready job matches this token", never another student's details. Rate-limited.
- **Hold / Fail:** needs a reason (dropdown plus optional note). The student sees a friendly message, not the staff note.
- Guard against double clicks: buttons disable while a request is in flight. The server rejects invalid transitions anyway.
- Downloading a PDF does **not** change a job's status.

---

## 7. Job and payment lifecycles

### 7.1 Upload status
`STAGED → USED (quote paid) | EXPIRED → DELETED`

### 7.2 Payment status
`CREATED → PENDING → PAID | FAILED | CANCELLED`
(`REFUNDED` exists only as a manual operator-marked state for the demo.)

### 7.3 Job status and allowed transitions

```
QUEUED     → PRINTING | ON_HOLD | CANCELLED
PRINTING   → READY | ON_HOLD | FAILED
ON_HOLD    → QUEUED (resume keeps original queue_sequence) | FAILED | CANCELLED
READY      → COLLECTED
COLLECTED  → (terminal)
FAILED     → (terminal)
CANCELLED  → (terminal)
```

Put the transition table in one place (`server/src/modules/jobs/transitions.ts`). Reject anything else with `409 Conflict`. Every transition writes an audit event.

Only **one job may be `PRINTING` per printer** at a time (enforce in the service plus a partial unique index).

---

## 8. Queue and ETA

All on the backend. The frontend only displays what the server calculates.

### 8.1 Ordering
- Active queue = jobs with status `QUEUED` (plus `PRINTING`, shown first) for a printer.
- Order by `queue_sequence ASC`. `queue_sequence` comes from a **PostgreSQL sequence** (`nextval`) called inside the payment-finalization transaction. That's the documented approach: it's monotonic, safe under concurrency, and never reused.
- `queue_entered_at` = server time at insertion (for display/audit only; the sequence decides order).
- Gaps in the sequence (from rolled-back transactions) are fine. Position is computed by counting, never read from the sequence.
- `ON_HOLD` jobs leave the active queue; when resumed, they keep their original sequence (and so their place).

### 8.2 Service time per job

```
impressions      = selected_pages × copies
print_seconds    = impressions / ppm(mode) × 60
handling_seconds = printer.handling_overhead_seconds          # finding, handing over, etc.
service_seconds  = print_seconds + handling_seconds
```

`ppm(mode)` = `printer.bw_ppm` or `printer.colour_ppm`. If double-sided, multiply by `printer.duplex_multiplier` (e.g. 1.3). In real shops, **handling time is usually bigger than print time**, so make the default overhead realistic (e.g. 60 s).

### 8.3 ETA for a job

```
remaining_current = max(0, current.service_seconds − elapsed_since_started)   # 0 if none printing
eta_seconds(J)    = remaining_current + Σ service_seconds(jobs ahead of J) + service_seconds(J)
```

- Show a **range**: `[eta × (1 − buffer), eta × (1 + buffer)]`, buffer configurable (default 25%), rounded to whole minutes, minimum 2 minutes.
- **Pre-payment estimate:** the same formula, imagining the job added to the end of the queue right now. Doesn't insert anything.
- **Paused printer or closed shop:** say "Shop is closed — your job will be printed when it reopens" instead of a fake ETA.
- Recalculate on every queue change (job queued, started, ready, held, cancelled, failed, printer paused/resumed) and push an SSE event.

### 8.4 Pure functions
Put the calculations in `server/src/modules/eta/eta.ts` as pure functions (no DB access) so they're easy to unit test.

---

## 9. Pricing

- Stored in the `PricingConfig` table (seeded). No hard-coded prices in the code.
- Money is **integer paise** (`amount_paise`). No floats for money, ever.
- Pricing basis: **per printed side** (default; configurable to per sheet).

```
billable_sides = selected_pages × copies
subtotal       = billable_sides × rate(mode)        # rate in paise
total          = max(subtotal, minimum_charge_paise)
```

**Placeholder demo rates** (not real shop prices): B&W ₹2 per side, colour ₹10 per side, minimum ₹2. Each quote stores the `pricing_version` used and is honoured until it expires. If prices change, an expired quote must be re-quoted; never charge an amount the student didn't see.

Sheet count for display:
```
sheets = single-sided ? selected_pages × copies
                      : ceil(selected_pages / 2) × copies
```
(No blank page is added to the PDF for odd duplex counts.)

---

## 10. Payments

### 10.1 Adapter interface (`server/src/modules/payments/provider.ts`)

```ts
interface PaymentProvider {
  name: string;               // 'mock' for now
  createOrder(input: { quoteId: string; amountPaise: number; receipt: string }):
    Promise<{ providerOrderId: string; checkout: CheckoutInfo }>;
  verifyWebhook(rawBody: Buffer, headers: IncomingHttpHeaders):
    { valid: boolean; event?: NormalizedPaymentEvent };
  fetchPayment(providerOrderId: string):
    Promise<{ status: 'PAID' | 'PENDING' | 'FAILED'; providerPaymentId?: string; amountPaise?: number }>;
}
```

No other module imports a gateway SDK directly. `PAYMENT_PROVIDER` env picks the implementation. For now only `mock` exists; a real gateway (e.g. Razorpay) is added after the college approves the project.

### 10.2 Mock provider (the only provider for the demo)
- `GET /mock-gateway/checkout/:orderId` serves a nicely designed fake UPI-style checkout: amount, shop name, a fake QR / UPI option, and three buttons: **Pay successfully**, **Fail payment**, **Leave pending**. Big "Demo — no real money" label.
- When clicked, it sends a webhook to `/api/payments/webhook` **signed with HMAC-SHA256** using `MOCK_WEBHOOK_SECRET`, just like a real gateway, then redirects back to the app.
- A hidden "developer options" section can **send the webhook twice** or **delay it**, to demonstrate idempotency during a presentation.

### 10.3 Adding a real gateway later (not now)
- Write a new class implementing `PaymentProvider`; verify webhook signatures using the **raw request body**; keep secret keys server-side only. Nothing outside `modules/payments/` should need to change.

### 10.4 Finalization flow (the most important code in the project)

`finalizePayment(providerOrderId, providerPaymentId, amountPaise, eventId)` in `server/src/modules/payments/finalize.ts`:

1. Called from the webhook handler (after signature verification) **and** from the status-check endpoint (after `fetchPayment` confirms `PAID`). Both paths use the same function.
2. In **one database transaction**:
   - Lock the payment row: `SELECT … FOR UPDATE`.
   - If already `PAID` with a job → return the existing job (**idempotent no-op**).
   - Check the amount matches the quote's `amount_paise` and the currency is INR. Mismatch → mark for review, don't enqueue.
   - Mark the payment `PAID`, set `verified_at = now()`.
   - Build the final PDF if it wasn't built at quote time (see §11), or confirm it exists.
   - `INSERT print_job` with `queue_sequence = nextval('queue_seq')`, a random pickup token, and status `QUEUED`.
   - Unique constraints (`print_jobs.payment_id`, `print_jobs.quote_id`) make a duplicate insert impossible even if the locking logic were wrong.
   - Record the webhook event ID in `processed_webhook_events` (unique) to skip replays.
   - Write audit events.
3. After commit: emit SSE `queue.updated` and `job.queued`.
4. If the final PDF is missing after payment: still create the job in `ON_HOLD` with reason `FILE_PROBLEM` so the payment is never lost; staff resolve it.

### 10.5 Security rules
- Never trust the browser's "success" redirect or query params.
- Never accept an amount from the client.
- Webhook route uses `express.raw({ type: 'application/json' })`, mounted **before** `express.json()`.
- Don't log raw webhook bodies containing payment details, or any secrets.

---

## 11. PDF handling and files

### 11.1 Upload validation (`POST /api/uploads`, multipart)
- Max size from `MAX_UPLOAD_MB`. Use `multer` with a disk or memory limit.
- Check the **magic bytes** (`%PDF-`) and open it with pdf-lib. Reject: not a PDF, corrupt, encrypted/password-protected, 0 pages, more than `MAX_PDF_PAGES`.
- Store it under a **generated UUID filename** in `UPLOAD_DIR/staged/`. Never use the user's filename as a path.
- Save the sanitized original filename for display only.
- Staged uploads expire after `STAGED_FILE_TTL_MINUTES`.

### 11.2 Final PDF
- Built with pdf-lib by copying the selected pages, in order, from the staged file into a new document → `UPLOAD_DIR/final/<uuid>.pdf`.
- Build it at **quote time** (so the preview of the final file can be shown and the page count is exact), and keep it linked to the quote. Finalization only checks it exists.
- Colour, sides and copies are **job metadata** shown to the operator, not baked into the PDF.

### 11.3 Access
- Files are **never** served from a public static folder.
- Students: `GET /api/uploads/:id/file` (owner only) for preview.
- Operators: `GET /api/operator/jobs/:id/file` (operator role only, job must be active).
- Every request checks ownership/role (no IDOR). IDs are UUIDs, but don't rely on that alone.

### 11.4 Cleanup job
A scheduled task (`node-cron`, every 10 minutes) that:
- Deletes staged files and final files for **unpaid** quotes past their expiry.
- **Skips** any upload whose quote has a `PENDING` payment (avoids deleting during verification); it can only be deleted after the payment has failed or the pending timeout has passed.
- Deletes final files of `COLLECTED` / `CANCELLED` / `FAILED` jobs older than `COMPLETED_FILE_RETENTION_HOURS`.
- Marks rows `DELETED` and writes a log line (no file contents).

---

## 12. Data model (Prisma)

Use `snake_case` table/column names via `@@map` / `@map`. UUID primary keys. `created_at` / `updated_at` everywhere.

- **User** — `id`, `name`, `email` (unique), `password_hash`, `roll_number` (unique, nullable for operators), `role` (`STUDENT` | `OPERATOR`).
- **CollegeDirectory** — `roll_number` (PK), `name`, `email`, `department`. Mock stand-in for the college database (§4.4).
- **Printer** — `id`, `name`, `bw_ppm`, `colour_ppm`, `colour_supported`, `duplex_supported`, `duplex_multiplier`, `handling_overhead_seconds`, `is_paused`.
- **ShopSettings** — single row: `is_open`, `closed_message`.
- **PricingConfig** — `id`, `version` (unique int), `basis` (`PER_SIDE` | `PER_SHEET`), `bw_rate_paise`, `colour_rate_paise`, `minimum_charge_paise`, `is_active`.
- **Upload** — `id`, `user_id`, `original_filename`, `storage_key`, `size_bytes`, `page_count`, `status`, `expires_at`.
- **Quote** — `id`, `user_id`, `upload_id`, `page_list` (int[] of selected page indexes), `copies`, `colour_mode` (`BW` | `COLOUR`), `sides` (`SINGLE` | `DOUBLE`), `selected_pages`, `billable_units`, `sheets`, `amount_paise`, `pricing_version`, `final_storage_key`, `eta_min_seconds`, `eta_max_seconds`, `expires_at`.
- **Payment** — `id`, `quote_id`, `user_id`, `provider`, `provider_order_id` (unique), `provider_payment_id` (unique, nullable), `amount_paise`, `currency`, `status`, `verified_at`, `idempotency_key` (unique).
- **ProcessedWebhookEvent** — `provider`, `event_id` (unique together), `received_at`.
- **PrintJob** — `id`, `user_id`, `quote_id` (unique), `payment_id` (unique), `printer_id`, `job_reference` (unique, e.g. `CP-0142`), `pickup_token` (unique), `queue_sequence` (bigint, unique), `queue_entered_at`, `status`, `hold_reason`, `student_message`, `staff_note`, `final_storage_key`, `selected_pages`, `copies`, `colour_mode`, `sides`, `estimated_service_seconds`, `started_at`, `ready_at`, `collected_at`.
  - Partial unique index: at most one `PRINTING` job per `printer_id` (raw SQL in the migration).
- **AuditEvent** — `id`, `job_id` (nullable), `payment_id` (nullable), `actor_user_id` (nullable for system), `type`, `from_status`, `to_status`, `reason`, `meta` (JSON), `created_at`.
- **Session** table for `connect-pg-simple`.
- PostgreSQL sequence **`queue_seq`** created in a raw SQL migration.

### 12.1 Pickup token decision
- Generated with `crypto.randomInt` from an alphabet without look-alike characters (`ABCDEFGHJKMNPQRSTUVWXYZ23456789`), 6 characters, shown as `XXX-XXX` (~30 bits).
- Stored as plaintext with a unique index so the owner can always see it again. It's only returned to the job's owner and checked by operators. Lookup is rate-limited (e.g. 10 attempts / minute / operator) and failed attempts are logged.
- Never derived from roll number, job ID, time, or a counter.
- Document this trade-off in the README. Possible hardening: store an HMAC instead and show the token only once.

---

## 13. API

JSON everywhere. Error shape: `{ "error": { "code": "QUOTE_EXPIRED", "message": "..." } }`. Validate all inputs with Zod. Correct HTTP codes (400, 401, 403, 404, 409, 422, 429).

### Auth
| Method | Path | Notes |
|---|---|---|
| POST | `/api/auth/signup` | Students only |
| POST | `/api/auth/login` | Rate-limited |
| POST | `/api/auth/logout` | |
| GET | `/api/auth/me` | Current user + role |

### Student
| Method | Path | Notes |
|---|---|---|
| GET | `/api/shop/status` | Open/paused, queue length (public) |
| GET | `/api/pricing` | Active rates (public) |
| POST | `/api/uploads` | Multipart PDF |
| GET | `/api/uploads/:id` | Owner only |
| GET | `/api/uploads/:id/file` | Owner only, for preview |
| POST | `/api/quotes` | `{ uploadId, pageRange, copies, colourMode, sides }` → builds final PDF, price, ETA |
| GET | `/api/quotes/:id` | Owner only |
| GET | `/api/quotes/:id/file` | Final PDF preview, owner only |
| POST | `/api/quotes/:id/payment-order` | Header `Idempotency-Key`; returns existing open order if any |
| GET | `/api/payments/:id/status` | Calls `fetchPayment` if still pending, may finalize |
| GET | `/api/jobs` | My jobs |
| GET | `/api/jobs/:id` | Owner only; position + ETA |
| POST | `/api/jobs/:id/cancel` | Only if `QUEUED` |
| GET | `/api/events` | SSE stream for my jobs |

### Payment provider
| Method | Path | Notes |
|---|---|---|
| POST | `/api/payments/webhook` | Raw body, signature verified, idempotent |
| GET | `/mock-gateway/checkout/:orderId` | Mock provider only |

### Operator (role `OPERATOR`)
| Method | Path |
|---|---|
| GET | `/api/operator/queue` |
| GET | `/api/operator/jobs/:id` |
| GET | `/api/operator/jobs/:id/file` |
| POST | `/api/operator/jobs/:id/start` |
| POST | `/api/operator/jobs/:id/ready` |
| POST | `/api/operator/jobs/:id/hold` (`{ reason, studentMessage, staffNote }`) |
| POST | `/api/operator/jobs/:id/resume` |
| POST | `/api/operator/jobs/:id/fail` |
| POST | `/api/operator/collect` (`{ token }`) → returns the job; then `POST /api/operator/jobs/:id/collect` |
| POST | `/api/operator/printer/pause` · `/resume` |
| POST | `/api/operator/shop/open` · `/close` |
| GET | `/api/operator/events` (SSE) |

### SSE events
`job.queued`, `job.updated` (status/position/eta), `queue.updated`, `shop.status_changed`. Students only get events for their own jobs; operators get queue-wide events. Check the session when the stream opens. Events are hints: the client refetches the authoritative state on receipt and on reconnect.

---

## 14. Testing (required)

Use a separate test database (`DATABASE_URL_TEST`); reset it between test files.

### Unit (pure functions)
- Page-range parser: `"1-3,5"`, `"all"`, invalid input, out-of-bounds pages, duplicates.
- Price: B&W/colour, single/double, copies, minimum charge, integer paise only.
- Sheets for odd/even pages and duplex.
- Service time and ETA: empty queue, one printing job with elapsed time, several jobs, paused printer.
- Job transition table: allowed vs rejected moves.
- Token generator: alphabet, length, uniqueness over many samples.

### Integration (Supertest + real Postgres)
- Upload a valid PDF → quote → correct final page count in the generated PDF.
- Reject a non-PDF renamed to `.pdf`, an encrypted PDF, an oversize file.
- Mock payment success webhook → **exactly one** `QUEUED` job.
- **Same webhook sent twice → still one job, one token.**
- Invalid signature → 400, no job.
- Payment failed → no job; quote still payable while valid.
- Browser never returns, webhook arrives → job exists and shows in `/api/jobs`.
- Status endpoint finalizes when the webhook is missing.
- Expired quote → cannot create a payment order.
- Student A gets `404/403` for Student B's upload, quote, job, and file.
- Student gets `403` on operator routes.
- Operator flow: start → ready → collect with the right token; wrong token → generic 404.
- Invalid transition (e.g. `QUEUED → COLLECTED`) → 409.
- Cleanup deletes expired staged files but not files of active paid jobs or pending payments.

### Concurrency
- Fire 20 parallel `finalizePayment` calls across 10 different payments (two per payment) with `Promise.all` → exactly 10 jobs, unique `queue_sequence`s, positions match sequence order.

`npm test` must pass before a phase counts as done.

---

## 15. Project structure

```
campusprint/
├── README.md                 # this spec
├── CLAUDE.md                 # short working rules for Claude Code
├── docker-compose.yml        # postgres (+ test db)
├── .env.example
├── package.json              # npm workspaces
├── shared/
│   └── src/                  # zod schemas, enums, shared types
├── server/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   ├── src/
│   │   ├── app.ts            # express app (no listen) for tests
│   │   ├── index.ts          # starts server + cron
│   │   ├── config.ts         # env parsing with zod
│   │   ├── middleware/       # auth, roles, errors, rate limits
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── uploads/
│   │   │   ├── pdf/
│   │   │   ├── quotes/
│   │   │   ├── pricing/
│   │   │   ├── payments/     # provider.ts, mock.ts, finalize.ts, webhook.ts
│   │   │   ├── jobs/         # transitions.ts, service.ts
│   │   │   ├── queue/
│   │   │   ├── eta/
│   │   │   ├── operator/
│   │   │   ├── events/       # SSE hub
│   │   │   ├── audit/
│   │   │   └── cleanup/
│   │   └── lib/              # prisma client, logger, storage
│   └── test/
└── client/
    └── src/
        ├── api/              # typed fetch wrappers
        ├── components/
        ├── pages/
        │   ├── student/
        │   └── operator/
        ├── hooks/            # useJobEvents (SSE), useAuth
        └── main.tsx
```

---

## 16. Environment variables (`.env.example`, placeholders only)

```env
NODE_ENV=development
PORT=5000
APP_BASE_URL=http://localhost:5173
API_BASE_URL=http://localhost:5000

DATABASE_URL=postgresql://campusprint:campusprint@localhost:5432/campusprint
DATABASE_URL_TEST=postgresql://campusprint:campusprint@localhost:5433/campusprint_test
SESSION_SECRET=replace-with-a-long-random-string

UPLOAD_DIR=./storage
MAX_UPLOAD_MB=25
MAX_PDF_PAGES=300
MAX_COPIES=50
STAGED_FILE_TTL_MINUTES=60
QUOTE_TTL_MINUTES=15
PAYMENT_PENDING_TIMEOUT_MINUTES=30
COMPLETED_FILE_RETENTION_HOURS=24
ETA_BUFFER_PERCENT=25

PAYMENT_PROVIDER=mock            # only "mock" for the demo
MOCK_WEBHOOK_SECRET=replace-me
```

Printer speeds and prices live in the database (seeded), not in env. Never commit `.env`.

### 16.1 Seed data
- Operator: `operator@campusprint.test` / `operator123` (demo only).
- Students: `student1@campusprint.test` and `student2@campusprint.test` / `student123`, roll numbers `22CS001`, `22CS002`.
- Mock college directory: ~20 fake students (`22CS001`–`22CS020` etc.) so new sign-ups can be demoed; at least one roll number left without an account.
- Printer: "Main Printer", B&W 30 ppm, colour 12 ppm, colour and duplex supported, duplex multiplier 1.3, handling overhead 60 s.
- Active pricing v1 with the placeholder rates from §9.
- Shop open.
- A few sample PDFs in `server/prisma/sample-pdfs/` (generated by script, no real student documents).

---

## 17. Build phases

Build **one phase at a time**. Keep the app running after each phase. Don't generate the whole app in one go.

### Phase 0 — Setup and plan
- Confirm the repo is empty. Create the monorepo, workspaces, TypeScript configs, ESLint/Prettier, Docker Compose for Postgres (dev + test), `.env.example`, a basic `client` and `server` that start.
- **Done when:** `docker compose up -d`, `npm install`, `npm run dev` runs both the client and an `/api/health` endpoint.

### Phase 1 — Database, auth, roles
- Prisma schema (all models above), migrations including `queue_seq` and the partial index, seed script.
- Sessions, signup/login/logout/me, `requireAuth` and `requireRole` middleware, rate-limited login.
- Client: login/signup pages, protected student and operator layouts.
- Tests: auth, role checks.
- **Done when:** a seeded student and operator each log in and land in their own area; a student gets 403 on operator APIs.

### Phase 2 — Upload and print preview
- Upload validation and private storage, pdf.js preview (greyscale for B&W, sheet pairing for double-sided), simple page-range parser, settings form, sticky summary.
- **Done when:** a student uploads a PDF, sees exactly how it will print, picks settings, and sees a correct summary; bad files are rejected with clear messages.

### Phase 3 — Quote, pricing, ETA
- Pricing module, final PDF generation, quote snapshot with expiry, ETA pure functions, quote screen with the "not reserved" message.
- **Done when:** the quote shows the right price, sheets, a provisional estimate, and a final PDF preview with exactly the chosen pages.

### Phase 4 — Payments and queue entry
- Provider adapter, mock gateway page, webhook route (raw body), `finalizePayment`, status endpoint, pickup tokens, payment screens, job tracking page.
- Idempotency and concurrency tests.
- **Done when:** paying through the mock gateway puts exactly one job in the queue; duplicate/parallel webhooks never duplicate jobs; failed/pending payments never enter the queue.

### Phase 5 — Operator dashboard
- Queue view, now-printing/next-up cards, download, start/ready/hold/resume/fail, token collection, shop open/close, printer pause, audit events, position/ETA recalculation.
- **Done when:** an operator can take a job from Queued to Collected entirely in the dashboard, and the student's page reflects each step.

### Phase 6 — Live updates, cleanup, polish
- SSE hub with polling fallback, cleanup cron, mobile layout, accessibility pass, empty/loading/error states.
- **Done when:** two browser windows (student and operator) update each other without refreshing; expired files are cleaned up.

### Phase 7 — Deploy and showcase (for the college demo)
- Production build, Dockerfile (or platform config), deploy the API and a managed Postgres, persistent disk or object storage for PDFs, HTTPS, secure cookies.
- Final README section for humans: screenshots, demo accounts, architecture diagram, "how payments stay correct" explanation, known limitations, future work.
- **Done when:** the live URL works end to end with the demo accounts.

### Acceptance scenario (run manually at the end of Phase 5 and again after deploy)
1. Student A uploads, configures, sees the quote and provisional estimate.
2. Student A opens checkout and stops ("Leave pending").
3. Student B uploads and pays → **position 1**.
4. Student A pays → **position 2**.
5. Operator sees B ahead of A, downloads B's PDF, starts it, marks it ready.
6. B's page shows "Ready"; B gives the token; operator confirms collected.
7. A's position and ETA update live.
8. A can never see B's file or job, and vice versa.

---

## 18. Rules for Claude Code

### Always
- Read this README before starting each phase; follow it over your own defaults.
- Keep business logic (pricing, queue order, ETA, payment finalization, authorization) on the server.
- Use transactions plus unique constraints for payment → job finalization.
- Use integer paise for money.
- Validate all input with Zod; return the standard error shape.
- Write tests for each phase's rules; run them; report the results honestly.
- Keep code readable: small modules, clear names, comments where the *why* isn't obvious.
- Show clear loading, empty, success, pending and error states.
- Make the UI mobile-first and keyboard-accessible; never show status by colour alone.

### Never
- Trust client prices, client timestamps, client "payment success", or client-sent roles.
- Use the roll number as a password, token, or secret.
- Serve PDFs from a public folder or put tokens/roll numbers in URLs.
- Mark a job printed/ready because its PDF was downloaded.
- Commit secrets, `.env`, or real student documents.
- Claim a feature works without having run it or its tests.
- Jump ahead to later phases or add out-of-scope features without asking.

### After each phase, report
1. What was built.
2. Files created/changed.
3. How to run it (commands, migrations, seed).
4. Tests run and results.
5. Known limitations and what's next.

### If something in this spec is unclear or seems wrong
Pick the simplest option that keeps the core rules (§1.2, §10.4, §4.3) intact, note the decision in `docs/decisions.md`, and mention it in the phase report.

---

## 19. Future work (after the college approves)

- Real college login: replace `MockDirectoryProvider` with the college database / SSO.
- Real payments: add a gateway provider (e.g. Razorpay) with the shop's own merchant account.
- Mobile app reusing the same API.
- Page editor: reorder, rotate, delete pages.
- Planned pickup time ("I'll collect after 3 PM") so the operator can prioritize.
- Extras: binding, A3, thick paper.
- Pay-at-counter / UPI-reference mode.
- Notifications (email, WhatsApp, push).
- College Google sign-in restricted to the college domain.
- QR code pickup tokens.
- Multiple printers with capability-aware assignment.
- ETA calibration from real start→ready durations.
- Analytics: peak hours, average turnaround (prove the break-time rush got smaller!).
- Admin UI for prices, printer speeds, and operator accounts.
