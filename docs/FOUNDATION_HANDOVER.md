# Foundation handover — RodaLens

**Status: IMPLEMENTED (foundation gate), awaiting lead acceptance.**
Commit: `3795a5b` — "Foundation: Next.js+Supabase skeleton, auth, RLS migration, vehicle smoke path, CI" (branch `main`, local repo, not pushed — pushing requires authorisation).
Date: 2026-12-05.

## What exists

- **Stack (pinned in `package-lock.json`):** Next.js 16.5.0 (App Router, Turbopack, `cacheComponents: true`), React 19.3.1, TypeScript strict, Tailwind CSS 4.3.3, `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.120.0, Zod 4.6.7, Vitest 3.2.7, Playwright 1.65.2. One package manager (npm).
- **Structure:** `src/app` (routes), `src/app/api/v1` (HTTP boundary), `src/features/{garage,verify,repair,protect}` (feature folders), `src/components/{ui,layout,shared}`, `src/lib/{supabase,ai,validation,utils,api}`, `src/types`, `supabase/migrations`, `tests/{unit,e2e}`, `.github/workflows/ci.yml`.
- **Auth:** email/password via Supabase SSR. Sign-up/sign-in/sign-out route handlers (`/auth/sign-up|sign-in|sign-out`), email-confirmation callback (`/auth/callback`), middleware session refresh + redirects (`src/middleware.ts` + `src/lib/supabase/middleware.ts`). Server handlers always derive the user via `getUser()`; no client-supplied owner IDs anywhere.
- **Shell/UI:** responsive app shell with desktop sidebar + mobile bottom nav (`/app`), landing page, login/signup screens with error/status feedback, `ModuleScaffold` "not implemented" states for Garage/Verify/Repair/Protect, loading/error/not-found states, visible focus styles, 44px targets. Design tokens from `docs/DESIGN_SYSTEM.md` implemented as Tailwind 4 theme (`src/app/globals.css`): Obsidian/Volt Lime/Off White/Titanium/Ink/Line + semantic status colours, Geist font, tabular numerals helper.
- **Database:** `supabase/migrations/0001_init.sql` — all 16 tables from DATABASE_SCHEMA (vehicles, odometer_readings, service_records, maintenance_rules, repair_sessions, documents, quotes, quote_lines, price_references, quote_analyses, approval_snapshots, invoices, invoice_lines, reconciliations, audit_events, operation_requests), explicit enums, sen-bounded check constraints, MYR-only currency, composite same-owner FKs `(parent_id, owner_id)`, `(session_id, version)` uniqueness, immutability triggers on confirmed quotes/invoices, snapshots and audit events, pointer-integrity trigger on session active/accepted IDs, RLS with `using` + `with check` on every private table, read-only eligible/verified policies on curated reference tables, private `documents` storage bucket with owner-folder-prefixed policies.
- **Shared lib:** typed API envelope (`{data}` / `{error:{code,message,requestId,fields}}`, `Cache-Control: no-store`, error classes, `withApiErrors` wrapper) in `src/lib/api/envelope.ts`; Zod schemas, upload guardrails (10 MB, MIME allow-list, magic-byte sniff, 50-line cap), integer-sen helpers in `src/lib/validation/schemas.ts`; provider-neutral AI interface + strict extraction-output schema + `UnconfiguredAiAdapter` (honest `AiUnavailableError`, never fabricates) in `src/lib/ai/adapter.ts`.
- **Smoke path:** `GET/POST /api/v1/vehicles`, `GET/PATCH /api/v1/vehicles/{id}` backed by `src/features/garage/services/vehicles.ts` (ownership check, 404 on cross-owner, RLS defence in depth). `GET /api/v1/health`.
- **Hand-written DB row types** in `src/types/database.ts` mirroring the migration. Regenerate with `npx supabase gen types typescript` once a project is linked.

## Actual check results (2026-12-05, local macOS, Node v25.7.0)

| Command | Result |
|---|---|
| `npm run lint` | PASS (0 errors, 0 warnings) |
| `npx tsc --noEmit` | PASS |
| `npm test` | PASS — 3 files, 16/16 unit tests (vehicle schema strictness incl. unknown-field rejection, upload guardrails, magic-byte sniffing, sen money helpers, AI adapter unconfigured behaviour + extraction schema, API envelope incl. no internal leakage, no-store caching) |
| `npm run build` | PASS — all routes compiled; `/login`, `/signup` static, rest dynamic |
| `npm run test:e2e` | 3 SKIPPED — no Supabase credentials in this environment; dev server cannot start and isolation tests require two configured accounts. Deliberate honest skip, not a pass. |

**Not yet verified against a real database:** RLS isolation, migration application, cross-user storage access — these require a Supabase project. This is the primary outstanding validation.

## Setup (also in README)

1. Non-production Supabase project → `.env.local` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `APP_URL`.
2. Auth: enable email/password; either disable email confirmation locally or set redirect `<APP_URL>/auth/callback` in Supabase auth settings.
3. `npx supabase link --project-ref <ref> && npx supabase db push` (or run `0001_init.sql` in SQL editor). Local/dev only.
4. `npm run dev` → http://localhost:3000.

## Environment variables (names only)

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `APP_URL`, `AI_PROVIDER` (unset = AI disabled), `AI_API_KEY`, `AI_MODEL`. Service-role key deliberately not used.

## Working vs stub

- **Working:** landing, auth, protected shell + nav, vehicle CRUD API smoke path, health endpoint, all shared libs, migration file.
- **Stub:** `/app/garage|verify|repair|protect` pages render explicit "Not implemented yet" scaffolds. Contract endpoints for sessions/quotes/invoices/reconcile/close are intentionally absent (no 200-for-a-stub). AI adapter returns an explicit unavailable error.

## Known limitations / next steps per member

- **Lead (1):** verify RLS + storage isolation in a real project; confirm build-window and Supabase redirect config; then Repair (sessions, accept/close, state machine). Rate limiting not yet implemented — needed before any AI/upload route goes live. Validate migration SQL in Supabase (written to spec, not yet executed).
- **Member 2 (Verify):** implement real provider in `getAiAdapter()` branch on `AI_PROVIDER`; quotes/analyse endpoints; extraction UI. Shared extraction schema lives in `src/lib/ai/adapter.ts`.
- **Member 3 (Garage):** extend `src/features/garage/services/vehicles.ts` (do not duplicate routes); odometer/services endpoints; reminders. Vehicle DTO contract in `src/lib/validation/schemas.ts`.
- **Member 4 (Protect):** invoices/reconcile endpoints consume Repair's accepted snapshot via `approval_snapshots`; shared upload guardrails in `src/lib/validation/schemas.ts`.
- Next.js 16 notes: `dynamic = "force-dynamic"` is unsupported with `cacheComponents` — use `export const instant = false` for blocking auth-dependent pages (pattern used in the app layout); `middleware.ts` is deprecated in favour of `proxy.ts` (warning only, works today; consider renaming at integration).

## Open decisions

1. Build-window confirmation (docs say unverified) — lead.
2. Email confirmation on/off for pilot — lead.
3. AI provider/model — member 2 + lead.
4. Migration naming/regeneration workflow (Supabase CLI vs manual SQL editor) — lead.

Lead acceptance: **pending**.
