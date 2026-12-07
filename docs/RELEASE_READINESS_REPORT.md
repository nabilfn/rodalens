# Release readiness report

**Date:** 2026-12-06. **Verdict: NOT release-ready for real users until the credential-blocked checklist passes.** All P0 functionality is implemented and locally verified at the logic level; live-database verification and one product decision (AI provider) remain open. This report distinguishes what was verified locally from what has never run.

## 1. Implemented (verified locally)

| Area | Evidence |
|---|---|
| Auth (sign-up/in/out, refresh, protected routes) | Unit tests + build; flows coded per @supabase/ssr docs; **not exercised against a live DB** |
| Garage: vehicles, odometer (+corrections), service records, maintenance due logic | 12 unit tests covering corrections, chronological latest reading, time/distance due, unknown states |
| Verify: manual quote entry, sen-exact totals reconciliation, deterministic evidence engine (policy v1) | 18 unit tests; no fabricated ranges |
| Repair: state machine, immutable acceptance snapshots, idempotency | 10 unit tests incl. stale-state conflicts and snapshot-pointer mismatch |
| Protect: invoice drafts/confirm, reconciliation (matched/changed/added/removed/ambiguous), reviewed close + writeback | 10 unit tests; duplicate-write protection by unique constraint |
| Journey UI | All four modules wired; build compiles; **no automated UI/e2e run yet** |

**Automated checks (executed 2026-12-07):** `npm run lint` 0 problems · `tsc --noEmit` pass · Vitest 77/77 pass (11 files) · `npm run build` pass · `npm audit` 0 vulnerabilities. E2E: 3 skipped (no credentials). Rate limiting (migration 0002) and trusted-origin checks implemented; live-DB verification still pending.

## 2. Architecture summary

Next.js 16 App Router + TypeScript strict; feature-folder services with ownership checks; Supabase (Postgres/RLS/private Storage/Auth SSR); typed API envelope under `/api/v1`; Zod at all input boundaries; integer-sen money; state transitions via a single state machine; immutable quotes/invoices/snapshots enforced by DB triggers; close/writeback idempotent via `operation_requests` + unique `source_invoice_line_id`. Evidence engine is deterministic; AI is provider-neutral and currently unconfigured (honest failure, manual fallback).

## 3. Database and migration status

`supabase/migrations/0001_init.sql` written to spec (16 tables, RLS, storage policies, triggers). **Never applied to any database** — application and live RLS verification are pending (checklist: `docs/TEST_EVIDENCE.md`).

## 4. Security validation status

- Ownership checks: implemented in every service (server-derived user; cross-owner → 404) and unit-tested at service level. **RLS in live Postgres: not verified.**
- Uploads: size/MIME/magic-byte/consent guardrails tested. Storage cross-user access: **not verified live**.
- No secrets in repo (`.gitignore` covers `.env*`); CI uses placeholders only.
- **Rate limiting: implemented** (Postgres fixed-window, migration 0002, wired into upload/extract/auth/mutations, fail-closed) — live behaviour verification pending staging.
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
| Real vehicle records maintained | ⚠️ code-complete, needs live DB |
| Quotation analysis with actual AI integration | ❌ no provider configured (manual path works) |
| Price assessments grounded in evidence | ✅ deterministic engine, empty until curated data imported |
| Repair sessions and approval records | ✅ (service-level tests) |
| Invoice reconciliation vs accepted quote | ✅ (service-level tests) |
| Completed services update history, no duplicates | ✅ (logic + constraints; live test pending) |
| User data isolation | ⚠️ service-level verified; RLS live test pending |
| Production build + tests pass | ✅ |
| Responsive and visually consistent | ⚠️ built to design system; no automated responsive test |
| Deployment documentation complete | ✅ |
| Limitations explicit | ✅ this report + KNOWN_LIMITATIONS |

**Go/no-go:** owner decides. Minimum bar for any pilot: deploy, pass the `docs/TEST_EVIDENCE.md` checklist, import curated rules/references (or accept honest unknowns), set a pilot consent + retention note.
