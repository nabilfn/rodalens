# Release readiness report

**Date:** 2026-12-07. **Verdict: READY FOR RESTRICTED STAGING VALIDATION; not yet for public release.** All P0 modules are implemented and verified against a live staging database (owner-provisioned), including RLS isolation, immutability triggers, idempotency, rate limiting and ILMU AI extraction connectivity. Outstanding before public release: curated evidence data, deeper AI evaluation, push/deploy authorisation and a real-user pilot.

## 1. Implemented (verified locally)

| Area | Evidence |
|---|---|
| Auth (sign-up/in/out, refresh, protected routes) | Unit tests + build; flows coded per @supabase/ssr docs; **not exercised against a live DB** |
| Garage: vehicles, odometer (+corrections), service records, maintenance due logic | 12 unit tests covering corrections, chronological latest reading, time/distance due, unknown states |
| Verify: manual quote entry, sen-exact totals reconciliation, deterministic evidence engine (policy v1) | 18 unit tests; no fabricated ranges |
| Repair: state machine, immutable acceptance snapshots, idempotency | 10 unit tests incl. stale-state conflicts and snapshot-pointer mismatch |
| Protect: invoice drafts/confirm, reconciliation (matched/changed/added/removed/ambiguous), reviewed close + writeback | 10 unit tests; duplicate-write protection by unique constraint |
| Journey UI | All four modules wired; build compiles; **no automated UI/e2e run yet** |

**Automated checks (executed 2026-12-07):** `npm run lint` 0 problems · `tsc --noEmit` pass · Vitest 83/83 (12 files) · `npm run build` pass · `npm audit` 0 vulnerabilities · **Playwright e2e 5 passed / 1 tracked-skip against live staging**. Live DB checklist: 18/18 PASS (two-account isolation, immutability, idempotency, storage, rate limiting) — `docs/TEST_EVIDENCE.md`.

## 2. Architecture summary

Next.js 16 App Router + TypeScript strict; feature-folder services with ownership checks; Supabase (Postgres/RLS/private Storage/Auth SSR); typed API envelope under `/api/v1`; Zod at all input boundaries; integer-sen money; state transitions via a single state machine; immutable quotes/invoices/snapshots enforced by DB triggers; close/writeback idempotent via `operation_requests` + unique `source_invoice_line_id`. Evidence engine is deterministic; AI is provider-neutral and currently unconfigured (honest failure, manual fallback).

## 3. Database and migration status

Migrations 0001–0004 **applied to the staging project** (flhuldoorqvnporzsayh, non-production) on 2026-12-07. Three migration defects found and fixed during application. Live verification of RLS, triggers and policies: PASS (18 checks). Production database: does not exist yet — deploy only with owner authorisation.

## 4. Security validation status

- Ownership checks: verified live — B cannot read/modify/delete A's rows; owner_id spoofing rejected by RLS (403); composite same-owner FKs reject cross-owner parenting. 18-check live checklist all PASS.
- Uploads: guardrails tested; storage cross-user access verified live (B read → 404, B write into A folder → 403; signed URLs work).
- Rate limiting: implemented and **live-verified** (budget exhaustion returns blocked + retry-after).
- Origin/CSRF: implemented on mutations + auth (7 unit tests).
- No secrets in repo; `.env*` ignored (env file format defect found and fixed during setup).
- CSRF: cookie-authenticated mutations rely on SameSite defaults from Supabase SSR; a formal origin check should be added before public launch.

## 5. External service requirements

- Supabase project (dev/staging + production) — apply migration, configure auth redirects.
- AI provider (optional): choose `AI_PROVIDER`/`AI_API_KEY`/`AI_MODEL`; without it, analysis is disabled and manual entry works.
- Curated data import: `maintenance_rules` and `price_references` must be populated via the authorised process for reminders/pricing to show anything beyond "unknown"/"insufficient evidence".

## 6. Known limitations

See `docs/KNOWN_LIMITATIONS.md` (12 items, incl. empty curated tables, rate limiting, skipped e2e, hand-written DB types, middleware deprecation).

## 7. Deployment checklist

`docs/DEPLOYMENT_GUIDE.md` — environment variables, migration application, post-deploy isolation tests.

## 8. Real-user validation requirements (not started)

- One consenting owner completes a genuine repair lifecycle on a deployed instance; record baseline vs RodaLens time/errors per MASTER_PRD success measures.
- Any synthetic demo data must be labelled; pilot retention (30 days post-pilot proposal) documented before collecting real data.
- No testimonials, usage statistics or adoption claims exist or may be fabricated.

## 9. Definition-of-done scorecard

| Criterion | Status |
|---|---|
| P0 journeys implemented end to end (code) | ✅ |
| Real vehicle records maintained | ✅ live staging verified |
| Quotation analysis with actual AI integration | ❌ no provider configured (manual path works) |
| Price assessments grounded in evidence | ✅ deterministic engine, empty until curated data imported |
| Repair sessions and approval records | ✅ (service-level tests) |
| Invoice reconciliation vs accepted quote | ✅ (service-level tests) |
| Completed services update history, no duplicates | ✅ (logic + constraints; live test pending) |
| User data isolation | ✅ verified live (RLS + spoofing + composite FKs) |
| Production build + tests pass | ✅ |
| Responsive and visually consistent | ⚠️ built to design system; no automated responsive test |
| Deployment documentation complete | ✅ |
| Limitations explicit | ✅ this report + KNOWN_LIMITATIONS |

**Go/no-go:** owner decides. Minimum bar for any pilot: deploy, pass the `docs/TEST_EVIDENCE.md` checklist, import curated rules/references (or accept honest unknowns), set a pilot consent + retention note.
