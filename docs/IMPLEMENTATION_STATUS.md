# Implementation status

Updated: 2026-12-07 (live-integration baseline reconciliation). Evidence corrected against actual source, commits and fresh check runs — statuses distinguish *implemented & locally verified* from *live-DB / deployed / pilot verified*, which remain separate gates.

## Environment facts (2026-12-07)

- Node v25.7.0 (local). v25 is Current, not LTS. **Before deployment, run CI/build on Node 22 LTS** (the CI workflow already pins 22) and record that as the supported runtime.
- Remote `origin` = github.com/nabilfn/rodalens. Remote `main` tip = `af34e43` ("first commit", appends `# rodalens` to README) — this commit is shared by local and remote; **the full phase history has NOT been pushed** (all phase commits are local-only pending owner authorisation). Verified via `git log origin/main`.
- Fresh gate run 2026-12-07: `npm run lint` PASS (0 problems) · `npx tsc --noEmit` PASS (after clearing a stale `.next` cache; the transient `.next/types/validator.ts` error was a build artefact, not source) · Vitest **70/70 PASS** (10 files) · `npm run build` PASS.

## Phase / feature states

| Phase | Scope | Status | Commit | Evidence level |
|---|---|---|---|---|
| Foundation | Auth, shell, migration+RLS, shared libs, vehicle smoke path | DONE | `3795a5b` | local (unit + build); live-DB NOT verified |
| 1 — Garage | Vehicle CRUD UI, odometer + correction flow, service records, maintenance due logic, APIs | DONE | `37439f3` | local (5+7 unit tests + build) |
| 2 — Verify | Document upload guardrails, manual quote entry, draft→confirm with sen reconciliation, deterministic evidence engine | DONE | `a0a3bd3` | local (14+4 unit tests + build). AI extraction NOT wired (adapter unconfigured by design) |
| 3 — Repair | State machine, sessions, immutable acceptance snapshots, idempotency | DONE | `08ef0fe` | local (5+9 unit tests + build) |
| 4 — Protect | Invoice draft/confirm, deterministic reconciliation, reviewed mappings, idempotent close/writeback | DONE | `5a31e6a` | local (10 unit tests + build) |
| 5 — Integration | Journey UI wiring (Repair timeline, Protect compare/close, overview) | DONE | `03e0977` | local (build + typecheck); journey NOT run on live staging |
| 6 — Production readiness | Overview reflects working modules; placeholders removed | DONE (partial) | `ed4979b` | rate limiting + CSRF/origin checks missing (step 3 of live plan); proxy rename open |
| 7 — Launch docs | Doc set incl. release readiness report | DONE (docs only) | `a3270ef` | — |
| Reconcile baseline | `LIVE_INTEGRATION_PLAN.md`, corrected status/evidence | DONE | this commit | actual check runs recorded |

**Prior note corrected:** an earlier version of this file listed phases 2–4 as "NOT STARTED" — that was stale text from before those phases were implemented; the phase commits above were inspected and verified against source.

## Corrected unit test breakdown (70 total, from actual Vitest output 2026-12-07)

| File | Tests |
|---|---|
| evidence-engine.test.ts | 14 |
| validation.test.ts | 10 |
| reconciliation.test.ts | 10 |
| accept-quote.test.ts | 9 |
| maintenance.test.ts | 7 |
| odometer.test.ts | 5 |
| state-machine.test.ts | 5 |
| envelope.test.ts | 4 |
| quote-totals.test.ts | 4 |
| ai-adapter.test.ts | 2 |
| **Total** | **70** |

(The previous evidence doc's per-file list totalled 66 because accept-quote was counted as 5 instead of 9; regenerated from real output.)

## Live integration status (2026-12-07 — staging configured and verified)

Owner provisioned the staging Supabase project and selected ILMU as the AI provider. Executed same-day:

| Gate | Status | Evidence |
|---|---|---|
| Staging migration | **PASS** | `db push` applied 0001–0004; 3 real migration defects found and fixed (composite unique constraints, standard grants, storage bucket) |
| RLS owner isolation | **PASS** | 15+ live checks with two disposable accounts incl. spoofing, cross-owner FK, storage paths |
| Immutability triggers | **PASS** | quotes, snapshots reject UPDATE/DELETE on live Postgres |
| Idempotency + duplicate writeback | **PASS** | unique violations on retry; service record count stable |
| Rate limiter (Postgres RPC) | **PASS** | live budget enforcement with retry-after |
| ILMU AI extraction | **PASS (implemented + live connectivity + 1 synthetic sample)** | adapter wired behind consent; n=1 sample 100% field accuracy — no accuracy claim beyond that |
| E2E suite | **PASS — 5 passed / 1 tracked-skip** | Playwright against live staging via dev server |
| Unit tests | **PASS — 83/83** | 12 files |
| Build/lint/typecheck | **PASS** | — |
| Curated reference data | **NOT RUN** | templates + admin workflow in `docs/templates/CURATED_DATA_IMPORT.md`; needs permissioned real evidence |
| Deployment (Vercel staging) | **NOT RUN** | needs owner push/deploy authorisation |
| Real-user pilot | **NOT RUN** | after deployment |

Remaining blockers (owner): push to GitHub, staging deployment, curated evidence collection, pilot recruitment.
