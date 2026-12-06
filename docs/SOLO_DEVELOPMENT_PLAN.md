# Solo development plan

**Date:** 2026-12-06. **Strategy change:** single developer + AI-assisted engineering (per `RodaLens_Solo_Development_Master_Prompt.md`). The four-module ownership split and foundation-only stopping condition are superseded; all product, security and contract requirements from the docs remain in force.

## 1. Foundation audit (2026-12-06)

Checks run on commit `38a7cda`, Node v25.7.0, macOS:

| Check | Result |
|---|---|
| `npm run lint` | PASS — 0 errors, 0 warnings |
| `npx tsc --noEmit` | PASS |
| `npm test` | PASS — 3 files, 16/16 unit tests |
| `npm run build` | PASS — all routes compile |
| `npm run test:e2e` | 3 SKIPPED (no Supabase credentials; deliberate honest skip) |

### Findings

**Complete and working**
- Auth (sign-up/in/out, confirmation callback, middleware refresh + protection), server-derived identity everywhere.
- Responsive app shell, landing/auth pages, design tokens, explicit module scaffolds, error/loading/empty states.
- Migration `0001_init.sql`: all 16 tables, enums, sen constraints, composite same-owner FKs, immutability triggers, session pointer-integrity trigger, RLS on every private table, curated reference read policies, private `documents` bucket policies.
- Shared libs: typed API envelope (`no-store`, error codes, no internal leakage), Zod schemas (strict unknown-field rejection), upload guardrails (10 MB / MIME / magic-byte sniff / 50-line cap), integer-sen helpers, provider-neutral AI adapter with honest unconfigured failure, hand-written DB row types.
- Vehicle smoke path: `GET/POST /api/v1/vehicles`, `GET/PATCH /api/v1/vehicles/{id}` with cross-owner → 404.
- CI workflow covering lint/typecheck/unit/build; e2e step configured but needs credentials.

**Incomplete / to build (phases)**
1. No odometer, service-record, maintenance-rule endpoints or Garage UI (Phase 1).
2. No document upload route, quote/invoice entry or extraction flow (Phase 2).
3. No sessions, quote versioning, acceptance snapshots or state machine (Phase 3).
4. No invoices, reconciliation or service writeback (Phase 4).
5. Rate limiting absent — must exist before any AI/upload route ships.
6. Migration never applied to a real Supabase project; RLS untested in a live DB (external blocker, see below).
7. Module pages are scaffolds; overview page must be replaced once modules exist.

**Discrepancies / notes**
- Next.js 16 deprecates `middleware.ts` → `proxy.ts` (warning only). Rename during Phase 6 polish.
- `dynamic = "force-dynamic"` unsupported with `cacheComponents`; use `export const instant = false` (already applied in app layout).
- Hand-written DB types in `src/types/database.ts` must be regenerated with Supabase CLI once a project is linked.

### External blocker (documented, non-blocking for code work)
No Supabase credentials exist in this environment, so live DB/RLS/storage verification and real AI-provider integration cannot be executed here. All DB-touching logic is therefore built against the typed migration + unit tests, with an explicit verification checklist deferred to an environment with credentials. This will be re-stated in `TEST_EVIDENCE.md`; no check results will be claimed that did not run.

## 2. Prioritised backlog and execution sequence

| Phase | Scope | Depends on |
|---|---|---|
| 1 — Garage | Odometer log + corrections, service records, vehicle CRUD UI, maintenance rules read + due logic (time vs distance), reminders with provenance | — |
| 2 — Verify | Document upload route (guardrails + audit), AI extraction call behind explicit user action, manual quote entry, draft → confirm with sen reconciliation, evidence engine (deterministic eligibility + observed range), history cross-reference + explanation | Phase 1 services |
| 3 — Repair | Sessions CRUD, quote confirm → session state transition, accept endpoint with immutable snapshot + idempotency (`operation_requests`), version handling | Phase 2 confirm |
| 4 — Protect | Invoice draft/confirm, deterministic reconciliation (matched/changed/added/removed/ambiguous), reviewed mappings, close/writeback transaction with duplicate protection | Phase 3 snapshots |
| 5 — Integration | Full journey screens, cross-module wiring via shared services (no internal HTTP), state consistency | 1–4 |
| 6 — Production readiness | Remove placeholders, real states everywhere, a11y/mobile pass, `proxy.ts` rename, rate limiting verified | 5 |
| 7 — Launch | Deployment guide, user guide, release readiness report | 6 |

P1 features (odometer AI scan, forecasting, Family Shield, RepairProof, PartLife) stay out of scope until all P0 gates pass.

## 3. Rules adopted

- Small commits per feature; run lint/typecheck/tests/build at each phase gate.
- No push, no deploy, no destructive DB ops without explicit authorisation.
- No fabricated prices, citations, test results, testimonials or usage claims.
- Progress persisted here and in `docs/IMPLEMENTATION_STATUS.md` after each phase so any future session can resume.
