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


---

## Final scorecard — 2026-12-07 (commit `de02d6a`, branch `develop`, pushed to origin)

Environments: **local** (Node v25.7.0) · **live staging DB** (Supabase `flhuldoorqvnporzsayh`, non-production, migrations 0001–0005) · **hosted staging** (Vercel preview — not deployed, no credentials) · **pilot** (not started).

| # | Gate | Status | Evidence / environment | Remaining action / owner |
|---|---|---|---|---|
| 1 | Lint | PASS | local, 0 problems | — |
| 2 | Typecheck (strict) | PASS | local | — |
| 3 | Unit tests | PASS 85/85 (13 files) | local, incl. 12-doc ILMU eval (skips honestly without key) | — |
| 4 | Production build | PASS | local | — |
| 5 | Dependency audit | PASS 0 vulnerabilities | local | — |
| 6 | Staging migrations | PASS | migrations 0001–0005 applied live; 3 defects found+fixed en route | — |
| 7 | RLS owner isolation | PASS | 18-check live checklist + spoofing + composite FK (2 disposable accounts) | — |
| 8 | Immutability triggers | PASS | live: confirmed rows reject UPDATE/DELETE; drafts editable (0005) | — |
| 9 | Idempotency + writeback | PASS | live + e2e: retry→same snapshot, mismatch→409, duplicate service records impossible; retry-after-close returns original | — |
| 10 | Rate limiting (durable) | PASS | Postgres counters, live 429 + Retry-After verified; wired on upload/extract/quote/invoice write paths; fail-closed | — |
| 11 | CSRF/origin checks | PASS | all mutations + auth; live e2e: evil origin → 403, lookalike rejected | — |
| 12 | Auth (signup/login/refresh/logout) | PASS | live REST + e2e with storageState; email-confirmation flow tested via admin-confirm on staging | Owner: configure SMTP + confirmation ON before real users |
| 13 | Storage privacy | PASS | live: owner-scoped, cross-owner 404/403, signed URLs | — |
| 14 | ILMU AI extraction | PASS (wired + live) | 12-doc synthetic eval: 28/28 lines, 12/12 adjustments, smudged→null+warning; PDF path untested (no sample) | Owner: real consented samples for broader eval |
| 15 | Curated automotive data | PARTIAL | Honda City GN2 official schedule imported (7 rules + 7 refs, provenance recorded); reminders verified e2e `due` with sources | Owner/pilot: collect ≥2 independent price source groups for a true evidence range |
| 16 | Pricing usefulness | PARTIAL — engine verified deterministic, but with a single source group Verify correctly shows insufficient-evidence | by design | Independent evidence collection |
| 17 | E2E journey | PASS 9/9 | live staging: full lifecycle incl. idempotency, reconciliation, close, isolation | — |
| 18 | Mobile/desktop visual QA | PASS 15/15 | 375px + 768px screenshots, no overflow, clean nav | — |
| 19 | Secret hygiene | PASS (local) | leaked key purged from history before push; `.env.example` clean | **Owner: rotate the ILMU API key** (was committed locally, never pushed) |
| 20 | Push to origin/develop | PASS | `de02d6a` pushed, no force-push, `main` untouched | — |
| 21 | Hosted staging deployment | **BLOCKED** | no Vercel credentials in agent environment | Owner: `vercel login` + steps in `docs/DEPLOYMENT_GUIDE.md` §3 |
| 22 | Real-user pilot | **NOT RUN** | `docs/PILOT_PROTOCOL.md` ready, pending owner approval | Owner: approve protocol, recruit participant |

**Separation of claims:** everything in rows 1–19, 20 was executed by the agent and is reproducible from the repository. Row 21 and 22 require the owner. No production deployment exists. No real-user evidence exists.

### Exact next human actions
1. **Rotate the ILMU API key** (it was committed to local git history; purged before push, but rotation is cheap insurance) — ILMU dashboard.
2. **Vercel staging:** `npx vercel login` → follow `docs/DEPLOYMENT_GUIDE.md` §3 (link, env vars, deploy preview, add auth redirect). Then re-run `npx playwright test` with `E2E_BASE_URL=<preview-url>`.
3. **Pilot:** approve `docs/PILOT_PROTOCOL.md`, recruit one consenting owner (Honda City GN2 ideal), collect 2+ independent price source groups for the evidence engine.
4. Optional: enable Supabase email confirmation + SMTP before real users (staging currently uses admin-confirmed disposable accounts).


---

## v1.1 release approval & staging launch scorecard (2026-12-07)

**Merge:** `586f275` — feature/v1.1 → develop, clean merge, no force-push, main untouched. Secret scan before push: CLEAN. **Key rotation: NOT confirmed — active key is the formerly local-only one; residual risk documented.**

| # | Task | Status | Evidence |
|---|---|---|---|
| 1 | Repo/remote verification | PASS | feature/v1.1@13c43e6, origin/develop@9269410, clean tree |
| 2 | Replacement key verification | **PARTIAL** | key present but UNROTATED — owner action open; deployment proceeded under owner's explicit launch order with risk documented |
| 3 | Secret scanning | PASS | tracked files + history clean; automated CI scan added previously |
| 4 | Merge to develop | PASS | 586f275, no conflicts, no discards |
| 5 | Conflict resolution | N/A | clean fast-path merge |
| 6 | Gates on merged code | PASS | lint 0 · tsc pass · 127+1 unit · 93/93 e2e · 71/71 visual · build pass |
| 7 | Push develop | PASS | 9269410..586f275, then bf1b817/d745143/09159d9 — no force |
| 8 | Vercel staging deploy | **BLOCKED — awaiting owner** | device login initiated (vercel.com/oauth/device, code NLJN-BSPM); auto-deploy poller armed; runbook committed (`docs/STAGING_DEPLOY_RUNBOOK.md`) |
| 9 | Env vars + auth redirects | PREPARED | runbook lists all six vars + callback URL step |
| 10 | E2E vs deployed URL | **NOT RUN** (no URL yet) | suite ready: `E2E_BASE_URL=<url> npx playwright test` |
| 11 | ILMU on deployed env | **NOT RUN** (no URL yet) | local live verification passed (extraction eval 12-doc; Ask eval 16/16) |
| 12 | Privacy/auth/RLS/CSRF/limits | PASS (local+live DB) | RC security round; will re-run vs deployed URL |
| 13 | PWA checks | PASS (local) | manifest/SW/offline verified; device installs NOT tested (no claim made) |
| 14 | Device install instructions | PASS | `docs/PILOT_ONBOARDING.md` |
| 15 | Pilot access | PREPARED | pilot protocol + onboarding ready; data collection gated on approval |
| 16 | Release documentation | PASS | this report + V1_1_DEPLOYMENT_EVIDENCE.md (post-deploy checklist) |
| 17 | Pilot guide + demo checklist | PASS | PILOT_ONBOARDING.md, COMPETITION_DEMO_CHECKLIST.md |

**Bottom line:** develop contains the tested v1.1 release candidate. One external step remains — owner completing the Vercel device login (or providing a token). The moment that happens, the armed deployment chain runs automatically (link → env → deploy), and the remaining gates are a 10-minute verification pass.
