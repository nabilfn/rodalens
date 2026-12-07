# AI extraction evaluation — ILMU vision model

**Date:** 2026-12-07 · Commit: current `develop` history · Provider: ILMU (`api.ilmu.ai`, model `ilmu-vision-v1.3`, structured JSON mode, temperature 0) · All documents are **synthetic fixtures generated for this evaluation** — no real user data.

## Sample set (12 documents)

| # | Fixture | Language | Format difficulty |
|---|---|---|---|
| 01 | Quotation, 3 line items | EN | plain |
| 02 | Quotation with discount | EN | negative adjustment |
| 03 | Quotation with SST | EN | positive adjustment |
| 04 | Invoice, qty=2 tyres | EN | quantity > 1 |
| 05 | Quotation oil service | BM | plain |
| 06 | Invoice (same as 05) | BM | plain |
| 07 | Quotation battery | BM | plain |
| 08 | Invoice package + SST | BM | package line + tax |
| 09 | Quotation mixed terms | EN/BM | mixed terminology |
| 10 | Invoice 5 lines | EN | many lines |
| 11 | Quotation, rotated/low-contrast small text | EN | degraded image |
| 12 | Quotation with smudged amounts | EN | unknown values |

## Results (after prompt hardening, final run)

| Metric | Score | Denominator |
|---|---|---|
| Line-item detection (readable docs 01–11) | 28/28 | labels |
| Quantity extraction (readable docs) | 28/28 | items |
| Line totals in sen (readable docs) | 27/28 | items (doc 11: 1 item misread RM24→RM2.40, flagged with warning) |
| Adjustment (tax/discount) | 12/12 | docs |
| Grand total (docs 01–10) | 10/10 | docs |
| Unclear amounts never invented (doc 12) | PASS | model returns null + explicit "smudged and unreadable" warnings |
| Unsupported/mismatched MIME | recorded | provider tolerant; SVG still blocked at upload guardrail (`sniffUpload`) |

**Honest scope:** a 12-document synthetic convenience sample. This is NOT a general accuracy claim. Real-world accuracy requires consented/anonymised pilot documents (varied cameras, fonts, handwriting, OCR artefacts) per `docs/AI_AND_PRICING.md` before any public statement.

## Iterations and fixes made during evaluation

1. **Tax/discount handling** — initial prompt let the model leave SST as null while including it in the total; explicit rule ("taxes/discounts are NEVER line items") fixed reconciliation to exact.
2. **Smudged-amount integrity defect** — the model initially *invented* RM57.00 for a smudged `RM5?.00` with no warning. Prompt hardened: "if any digit is unclear… set null and add a warning. NEVER reconstruct a plausible amount." Retest: null + warnings. This is the most important integrity fix of the evaluation.
3. **Environment defect** — the adapter initially consumed `ILMU_BASE_URL` (an ILMUcode platform runtime variable pointing to `ilmu.invalid`); switched to the documented endpoint with a RodaLens-specific override.

## Known limitations

- Doc 11 (degraded image) shows the model can confuse RM/sen on small low-contrast text — a warning is emitted, but the user review step remains essential; never auto-confirm.
- PDF path uses the same adapter (`file` content part) but no PDF sample was evaluated (no generator available in the sandbox); to be tested with the first real consented documents.
- Evaluation harness: `tests/unit/ilmu-eval.test.ts` (skipped honestly when no API key; fixtures live outside the repository in `/tmp/ilmu-eval`).
