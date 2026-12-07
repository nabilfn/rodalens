# Changelog

All notable changes. Dates are implementation dates; nothing here claims deployment or user adoption.

## [0.7.0] — 2026-12-07 (live integration & release execution)

### Added
- Staging Supabase integration: migrations 0001–0004 applied live; RLS, immutability triggers, composite same-owner FKs, storage policies and rate limiter all verified against real Postgres with two disposable accounts (18-check live checklist in `docs/TEST_EVIDENCE.md`).
- ILMU AI adapter (`src/lib/ai/providers/ilmu.ts`): vision-model document extraction via OpenAI-compatible API, structured JSON mode, timeouts + one bounded retry, strict Zod validation, untrusted-document instructions ignored, unconfigured mode still honest. Owner-selected provider.
- Verify UI: document upload + consent gate + extraction review/correction flow before saving a draft; manual entry remains the fallback at every step.
- Playwright e2e now runs against live staging (5 passed): landing, auth redirect, health, unauthenticated 401 envelope, authenticated vehicle create/read + cookie-less isolation.
- Generated DB types from the live database (`src/types/database.generated.ts`).

### Fixed (defects found during live verification)
- Migration 0001: missing `unique (id, owner_id)` on five tables broke composite FKs; missing standard grants caused 42501 for authenticated role; documents bucket not created (idempotent fix in 0003).
- Middleware redirected API requests to `/login` instead of returning the typed 401 envelope; `/api/v1/health` now public.
- Dynamic route slug conflict (`[vehicleId]` vs `[id]`) crashed the dev server.
- Reconcile endpoint did not return the reconciliation id; acceptance idempotency keys were timestamp-based (retries would not dedupe).

### Security
- Vitest upgraded to 4 (clears tinypool RCE advisory); `npm audit` clean.
- Durable Postgres rate limiting live-verified (budget enforcement + retry-after).

## [0.6.0] — 2026-12-06 (solo development phases 5–6)

### Added
- Repair UI: session list/create, progress timeline, accepted-items view.
- Protect UI: manual invoice entry, confirmation, comparison display, reviewed reconciliation, close with service writeback.
- App overview now reflects working vehicles and open sessions.

### Notes
- All P0 backend paths and 70 unit tests in place; live-DB verification still pending (see KNOWN_LIMITATIONS).

## [0.5.0] — 2026-12-06 (phase 4 — Protect)

### Added
- Deterministic reconciliation engine: matched/changed/added/removed/ambiguous, sen-exact signed deltas reconciling to the net difference, ambiguity never silently fuzzy-matched.
- Invoice draft/confirm service + routes (`/api/v1/invoices`, `/api/v1/invoices/{id}/confirm`, `/sessions/{id}/reconcile`, `/reconciliations/{id}/confirm`, `/sessions/{id}/close`).
- Idempotent close transaction: reviewed reconciliation + owner-confirmed actual lines → service records (unique per invoice line), optional odometer reading, session closed via state service. Retries return existing result.

## [0.4.0] — 2026-12-06 (phase 3 — Repair)

### Added
- Session state machine with documented transitions; cancellation only pre-work with reason.
- Session service + routes (list/create/detail/transition).
- Owner acceptance with immutable snapshots, selected-line subset, signed adjustment, snapshot-pointer conflict detection, idempotency via `operation_requests`.
- Tests: state machine (5), accept flow (5).

## [0.3.0] — 2026-12-06 (phase 2 — Verify)

### Added
- Document upload route with guardrails (10 MB, MIME allow-list, magic-byte sniffing, explicit consent).
- Manual quote entry: draft creation, line-item schema, sen-exact totals reconciliation on confirm.
- Deterministic evidence engine (policy v1): ≥5 observations / ≥3 independent source groups / 180 days, scope/brand/region compatibility, observed min–max–median, honest insufficient_evidence.
- Extraction endpoint wired to the adapter contract; unconfigured provider returns explicit failure (manual entry preserved).
- Tests: evidence engine (14), totals (4).

## [0.2.0] — 2026-12-06 (phase 1 — Garage)

### Added
- Odometer log with backwards-reading rejection and explicit correction flow.
- Service records (manual, provenance-labelled) and document-linked writeback helper.
- Maintenance due logic: time vs distance, whichever first; unknown states honest; rule provenance surfaced.
- Garage UI: vehicle list/create, vehicle detail (readings, reminders, history), APIs for odometer/services/maintenance.
- Tests: odometer (5), maintenance (7).

## [0.1.0] — 2026-12-05 (foundation)

### Added
- Next.js 16/TypeScript/Tailwind 4/Supabase SSR scaffold with pinned versions and lockfile.
- Email/password auth, session refresh middleware, protected routes, auth callbacks.
- Initial migration `0001_init.sql`: 16 tables, enums, sen constraints, composite same-owner FKs, immutability triggers, pointer-integrity trigger, RLS on all private tables, curated reference read policies, private `documents` storage bucket.
- Typed API envelope, Zod schemas, upload guardrails, provider-neutral AI adapter (honest unconfigured failure), DB row types.
- Vehicle CRUD smoke path, responsive app shell, design tokens, CI workflow.
- 16 unit tests, build passing, `docs/FOUNDATION_HANDOVER.md`.
