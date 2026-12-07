# RodaLens

**TakTidur.exe | ILMUcode: Jom Bina | Foundation build (v0.1)**

Your car. Your clarity. A consumer-first Malaysian automotive service transparency platform, previously called BengkelOS.

## Status — solo development, all P0 phases implemented (2026-12-06)

All four modules are implemented as real vertical slices with 70 passing unit
tests and a passing production build. **Not yet verified against a live
database** — no Supabase credentials existed in this environment; the required
verification checklist is in `docs/TEST_EVIDENCE.md`. Read
`docs/RELEASE_READINESS_REPORT.md` before any pilot or deployment decision.

| Area | Status |
|---|---|
| Auth (email/password, Supabase SSR) | Implemented; live-DB verification pending |
| Garage | Vehicles, odometer log with correction flow, service history, sourced maintenance due logic |
| Verify | Manual quote entry, sen-exact totals reconciliation, deterministic evidence engine (policy v1), honest insufficient-evidence states |
| Repair | Session state machine, immutable acceptance snapshots, idempotency keys |
| Protect | Invoice entry, deterministic reconciliation (matched/changed/added/removed/ambiguous), reviewed close with idempotent service writeback |
| AI extraction | Interface + validation only; adapter reports unconfigured honestly, manual entry is the working path |
| Migration + RLS | Written (`supabase/migrations/0001_init.sql`), never applied to a live project |

> Original documentation pack is preserved: `docs/` (PRD, architecture, schema,
> contracts, design system, module prompts), `MASTER_PROMPT.md`,
> `AGENTS.md`, `CONTRIBUTING.md`.

## Setup

1. Node 22+ and npm.
2. `npm install`
3. Create a **non-production** Supabase project. Copy `.env.example` to
   `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `APP_URL`.
4. In the Supabase dashboard: enable email/password auth. Choose one:
   - disable email confirmation for fast local dev, **or**
   - keep confirmation on and set the redirect URL in Supabase auth settings
     to `<APP_URL>/auth/callback`.
5. Apply the migration: `npx supabase link --project-ref <ref>` then
   `npx supabase db push` (or paste `supabase/migrations/0001_init.sql` into
   the SQL editor). Never run against production without review.
6. `npm run dev` and open http://localhost:3000.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Local dev server |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright (needs configured env; skips isolation tests without credentials) |
| `npm run build` | Production build |

## Routes

- `/` landing, `/login`, `/signup` (public)
- `/app` overview (protected), `/app/garage[/vehicleId]`, `/app/verify`,
  `/app/repair[/sessionId]`, `/app/protect[/sessionId]`
- API (`/api/v1`, owner-scoped, typed envelope): vehicles CRUD, odometer,
  services, maintenance, document upload, quotes + confirm, session
  create/detail/transition/accept/close/reconcile, invoices + confirm,
  document extract, health.

## Guardrails

Never commit `.env*` (except `.env.example`), credentials, uploads or real
documents. Uploaded documents and AI output are untrusted data. No fabricated
prices, usage or test results. Do not push to `main`/`develop` directly.
# rodalens
