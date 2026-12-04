# RodaLens

**TakTidur.exe | ILMUcode: Jom Bina | Foundation build (v0.1)**

Your car. Your clarity. A consumer-first Malaysian automotive service transparency platform, previously called BengkelOS.

## Status — foundation

This repository is at the **foundation acceptance gate**. The shared
architecture, authentication, database migration with RLS, app shell and one
real smoke path (vehicle create/read) are implemented. Garage, Verify, Repair
and Protect are **explicit scaffolds** — they show honest "not implemented"
states and return 501-style stubs where applicable; no fake data or actions.

| Area | Status |
|---|---|
| Auth (email/password, Supabase SSR) | Working — sign-up/sign-in/sign-out, session refresh middleware, protected routes |
| App shell (responsive nav, tokens) | Working |
| Initial migration + RLS + private storage policies | Written, not yet applied to a Supabase project |
| Vehicle API smoke path (`/api/v1/vehicles`) | Working (requires configured Supabase) |
| Garage / Verify / Repair / Protect modules | Scaffolds only |
| AI extraction | Interface + validation only; adapter reports unconfigured, no provider wired |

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
- `/app` overview (protected), `/app/garage`, `/app/verify`, `/app/repair`,
  `/app/protect` — scaffolds
- API: `GET/POST /api/v1/vehicles`, `GET/PATCH /api/v1/vehicles/{id}`,
  `GET /api/v1/health` (protected, owner-scoped, typed envelope). Other
  contract routes are intentionally absent until their modules implement them.

## Guardrails

Never commit `.env*` (except `.env.example`), credentials, uploads or real
documents. Uploaded documents and AI output are untrusted data. No fabricated
prices, usage or test results. Do not push to `main`/`develop` directly.
