# Known limitations

2026-12-06. Honest disclosure of what does not work or is not yet verified.

## Blocked on external credentials

1. **No Supabase project configured in this environment.** The migration, RLS policies and storage rules are written and unit-tested at the logic level but have never been applied to a live database. Owner isolation against a real Postgres instance is NOT verified — see `docs/TEST_EVIDENCE.md` checklist.
2. **No AI provider key.** Document analysis (photo/PDF extraction) is disabled and reported honestly as unconfigured. The manual entry path covers the full workflow. When a provider is chosen, wire it in `src/lib/ai/adapter.ts` and record the evaluation sample per `docs/AI_AND_PRICING.md`.
3. **E2E suite skipped** (needs credentials + test accounts).

## Implemented but limited

4. **Rate limiting implemented but not verified live.** Migration `0002_rate_limits.sql` adds atomic Postgres fixed-window counters (`check_rate_limit` function) wired into upload/extract/auth/mutation routes with 429 handling and fail-closed enforcement. Behaviour against real Postgres (concurrency, expiry) must be confirmed on staging before public launch.
5. **Maintenance rules are empty by default.** Due tracking works only for models with curated, verified rows in `maintenance_rules` (lead-managed import; no self-serve rule creation). Vehicles without rules show honest "unknown" states.
6. **Price evidence is empty by default.** `price_references` must be populated via the authorised import path (consented/anonymised sources, ≥5 observations / ≥3 groups / 180 days policy v1). With an empty table every assessment correctly reports insufficient_evidence.
7. **Invoice flow is manual-entry first.** The session UI guides manual entry and reconciliation; ambiguous reconciliation items require the explicit review step (no single-click close while ambiguity exists).
8. **Document upload exists at API level with guardrails** (size, MIME, magic bytes, consent) but the session UI prioritises manual entry; the upload UI is not surfaced prominently until AI is configured.
9. **`middleware.ts` is deprecated in Next 16** in favour of `proxy.ts` (warning only). Rename during a quiet maintenance window.
10. **Hand-written DB types** (`src/types/database.ts`) mirror the migration manually; regenerate with Supabase CLI when a project is linked.

## Out of scope (P1/P2, per master prompt)

AI odometer scanning, cost forecasting, Family Shield, RepairProof, PartLife, workshop SaaS, community pricing, marketplace.

## Added 2026-12-07 (live-integration pass)

- Baseline reconciled: phase statuses corrected (2–4 were implemented), test evidence corrected 66→70, remote repo state documented (phase history unpushed).
- Rate limiting + origin checks implemented (above); vitest upgraded to 4 clearing 3 audit vulnerabilities (0 remaining).
- Fixed genuine journey defects: reconcile endpoint did not return the reconciliation id (confirm/close would have failed); acceptance idempotency keys were timestamp-based (retry would not dedupe).

## Not claimable

No competition compliance, market validation, user adoption, PDPA/legal compliance, or price accuracy claims are made anywhere in this repository without actual verification.
