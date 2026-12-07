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

## Genuinely missing / not yet verified (release blockers)

1. **Live database:** migration never applied; RLS, storage policies, immutability triggers, idempotency-in-Postgres all unverified. Needs owner-authorised staging project (step 2 of `LIVE_INTEGRATION_PLAN.md`).
2. **Rate limiting:** absent — durable (cross-instance) enforcement required before public exposure.
3. **CSRF/trusted-origin checks:** absent on cookie-authenticated mutations.
4. **AI provider:** none configured; manual path works. Owner decision + credentials required.
5. **Curated data:** `maintenance_rules` / `price_references` empty; import workflow to be validated (step 5).
6. **E2E journey:** skipped/fixme (needs staging + test accounts).
7. **Pilot:** no real-user validation yet.
