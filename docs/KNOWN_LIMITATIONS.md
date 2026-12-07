# Known limitations

2026-12-06. Honest disclosure of what does not work or is not yet verified.

## Resolved 2026-12-07 (staging live)

- Staging Supabase project provisioned by owner; migrations applied; RLS/isolation/immutability/idempotency/rate-limit verified live (see `docs/TEST_EVIDENCE.md`).
- ILMU AI provider wired (`src/lib/ai/providers/ilmu.ts`) with consent-gated extraction, timeouts, bounded retry, strict validation; live connectivity confirmed; one synthetic sample evaluated.
- E2E suite runs against live staging: 5 passed.

## Remaining limitations (current)

## Implemented but limited

4. **AI extraction evaluation depth.** ILMU extraction works live and validated 100% on one clearly-labelled synthetic sample — that is NOT an accuracy claim. Real consented/anonymised evaluation per `docs/AI_AND_PRICING.md` (Malay/English, photos, PDFs, poor quality) remains outstanding. PDF path uses the same adapter (file content part) and needs a real sample test.
5. **Curated data still empty.** `maintenance_rules` and `price_references` have no rows; due tracking shows honest "unknown" and pricing shows "insufficient evidence" until the permissioned import (`docs/templates/CURATED_DATA_IMPORT.md`) is executed with real sources.
7. **Invoice flow is manual-entry first.** The session UI guides manual entry and reconciliation; ambiguous reconciliation items require the explicit review step (no single-click close while ambiguity exists).
8. **Document upload exists at API level with guardrails** (size, MIME, magic bytes, consent) but the session UI prioritises manual entry; the upload UI is not surfaced prominently until AI is configured.
9. **`middleware.ts` deprecated in Next 16** in favour of `proxy.ts` (works, warning only). Rename during a quiet maintenance window; do not break session handling just to remove it.
10. **Hand-written DB types** (`src/types/database.ts`) mirror the migration manually; regenerate with Supabase CLI when a project is linked.

## Out of scope (P1/P2, per master prompt)

AI odometer scanning, cost forecasting, Family Shield, RepairProof, PartLife, workshop SaaS, community pricing, marketplace.

## Added 2026-12-07 (live-integration pass)

- Baseline reconciled: phase statuses corrected (2–4 were implemented), test evidence corrected 66→70, remote repo state documented (phase history unpushed).
- Rate limiting + origin checks implemented (above); vitest upgraded to 4 clearing 3 audit vulnerabilities (0 remaining).
- Fixed genuine journey defects: reconcile endpoint did not return the reconciliation id (confirm/close would have failed); acceptance idempotency keys were timestamp-based (retry would not dedupe).

## Not claimable

No competition compliance, market validation, user adoption, PDPA/legal compliance, or price accuracy claims are made anywhere in this repository without actual verification.
