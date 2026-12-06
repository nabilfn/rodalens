# Implementation status

Updated: 2026-12-06. Solo development per `docs/SOLO_DEVELOPMENT_PLAN.md`.

| Phase | Scope | Status | Commit | Gate evidence |
|---|---|---|---|---|
| Foundation | Auth, shell, migration+RLS, shared libs, vehicle smoke path | DONE | `3795a5b` | lint/typecheck/unit 16/16/build PASS; e2e skipped (no creds) |
| Audit + plan | `SOLO_DEVELOPMENT_PLAN.md` | DONE | (docs) | checks recorded in plan |
| 1 — Garage | Vehicle CRUD UI, odometer log with correction flow, service records, sourced maintenance reminders (time vs distance), APIs for odometer/services/maintenance | DONE | `37439f3` | lint 0 problems, typecheck OK, unit 28/28, build PASS |
| 2 — Verify | Document upload, AI extraction, manual quote entry, draft→confirm, evidence engine | NOT STARTED | — | — |
| 3 — Repair | Sessions, quote versioning, acceptance snapshots, idempotency | NOT STARTED | — | — |
| 4 — Protect | Invoice extraction, reconciliation, writeback | NOT STARTED | — | — |
| 5 — Integration | Repair/Protect journey UI, session timeline, invoice compare/close flow | DONE | `03e0977` | lint 0 problems, typecheck OK, unit 70/70, build PASS |
| 6 — Production readiness | Overview reflects working modules; placeholders removed | DONE (partial: rate limiting + proxy rename open) | `ed4979b` | full gate PASS |
| 7 — Launch | Docs set: TEST_EVIDENCE, KNOWN_LIMITATIONS, DEPLOYMENT_GUIDE, USER_GUIDE, CHANGELOG, RELEASE_READINESS_REPORT | DONE (docs only) | this commit | — |

## External blockers (cannot be executed in this environment)

- No Supabase credentials → live migration application, RLS cross-user verification, storage policies, and real auth flows against a DB remain untested. Checklist lives in `docs/TEST_EVIDENCE.md`.
- No AI provider key → extraction adapter stays `UnconfiguredAiAdapter` until credentials exist; manual entry remains the working path.

## Next actionable steps (resume points for any future session)

1. Configure a Supabase project → apply migration → run the `docs/TEST_EVIDENCE.md` live checklist (owner isolation, RLS, storage, immutability triggers).
2. Choose and wire an AI provider in `src/lib/ai/adapter.ts` (`getAiAdapter()`); record evaluation per `docs/AI_AND_PRICING.md`.
3. Add durable rate limiting to upload/extract endpoints before any AI route is public.
4. Import curated `maintenance_rules` / `price_references` for the pilot vehicle(s).
5. Complete the two-account isolation e2e (`test.fixme` in `tests/e2e/smoke.spec.ts`).
