# CLAUDE.md — CampusPrint

The full product spec is **README.md**. Read it before every phase and treat it as the source of truth, except where the “Demo scope” section of `docs/decisions.md` narrows it.

## Working rules
- Build one phase at a time (README §17). Start with Phase 0. Stop at the end of each phase and report (README §18).
- Don't move to the next phase until `npm test` passes and the phase's "Done when" is met.
- Ask before adding features from "Out of scope" / "Future work".
- Record any decision that departs from or fills a gap in the spec in `docs/decisions.md`.

## Design and UI work
- This is a demo for the college, so it must look polished (README §5.0).
- Use the `frontend-design` skill for any UI work if it's installed.
- Use shadcn/ui components (via the shadcn MCP if connected) and customise the theme.
- After building a screen, open it with the Playwright MCP, take screenshots at 375 px and 1280 px wide, and fix anything that looks off before reporting the phase done.
- Use Context7 (if connected) to check current docs for React, Vite, Tailwind, Prisma, pdf.js and pdf-lib instead of guessing APIs.

## Non-negotiables
- A job enters the queue **only** after the server verifies payment, exactly once (transaction + unique constraints + idempotent webhook).
- Queue order = PostgreSQL sequence `queue_seq`, assigned inside the finalization transaction.
- Money in integer paise. Prices, roles, timestamps and payment results from the client are never trusted.
- Every API route checks auth, role and ownership on the server.
- PDFs are private (never in a public folder); tokens are random, never derived from roll number or IDs.
- No secrets or real student files in git.

## Commands (keep this section updated as the project grows)
- `cp .env.example .env` — first time only; then replace the two placeholder secrets
- `docker compose up -d` — start Postgres (dev + test)
- `npm install` — install all workspaces
- `npm run dev` — run the API, the student site (localhost:5173) and the operator site (localhost:5174)
- `npm run db:deploy` then `npm run db:seed` — apply migrations and load the 80 demo students (safe to re-run)
- `npm run db:migrate` — only when creating a new migration (`prisma migrate dev`)
- `npm run db:reset` — wipe the dev database and re-seed
- Demo logins: `22cs001@xyzcollege.edu.in` … `22ce020@xyzcollege.edu.in`, password `student123`; 10 roll numbers are left for live sign-up (see the seed output). Operators: `operator1@xyzcollege.edu.in` / `operator2@…`, password `operator123`
- `docker compose --profile app up -d --build` — the whole app in Docker: students on port 8080, operators on 8081 (own database); `docker compose --profile app down` to stop
- `npm run share` — host the demo from this laptop: starts Docker, the app and two free Cloudflare links, and prints the links (also saved to `share-links.txt`). Links are new after each restart. On networks that block tunnels (this college Wi-Fi) it prints only the same-Wi-Fi links. `npm run share:stop` takes it down
- `npm run samples -w server` — rebuild the fake test PDFs: 5 to print in `test-pdfs/` (1–48 pages, one landscape) and `test-pdfs/should-fail/` (one per upload error)
- `npm test` — run all tests
- `npm run lint` / `npm run format` — ESLint + Prettier
- `npm run typecheck` / `npm run build` — type checks; production client build
