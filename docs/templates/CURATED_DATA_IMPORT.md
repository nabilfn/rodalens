# Curated reference data — validated import template and admin workflow

Import is **lead/admin only** via the SQL editor or an authorised server script. There are no client writes to `price_references` or `maintenance_rules` (RLS blocks them; policies grant only `select` of eligible/verified rows).

## 1. `maintenance_rules` import template (CSV → SQL)

Required columns; `null` where unknown — never guessed:

```csv
make,model,variant,year_from,year_to,category_code,interval_km,interval_months,source_title,source_url,source_date,verification_status,notes
Perodua,Myvi,,2018,2025,engine_oil,5000,6,Perodua service booklet (MY) — periodic maintenance,https://www.perodua.com.my/...,,verified,Schedule A: normal operating conditions
```

Validation rules (checked before import):
- `category_code` ∈ KNOWN_CATEGORY_CODES (see `src/lib/validation/schemas.ts`).
- At least one of `interval_km` / `interval_months` present and positive.
- `verification_status` = `verified` only when the source document was actually inspected; otherwise `unverified` (never surfaced to users).
- Variant/year applicability must come from the source document, not assumed.
- One row per (make, model, variant-scope, category) — overlapping rows must be reconciled before import.

## 2. `price_references` import template (CSV → SQL)

```csv
category_code,make,model,variant,year_from,year_to,part_brand,part_number,part_grade,scope,region,observed_on,amount_sen,quantity,source_group,source_title,source_url,evidence_note,status,duplicate_key
engine_oil,Perodua,Myvi,,, Shell Helix HX8,,,,installed,klang_valley,2026-11-20,18000,4,vendor-maju-jaya,Consented anonymised invoice #114 (redacted),,Full synthetic 4L installed; agreed anonymisation on file,eligible,engine_oil|myvi|installed|klang_valley|2026-11-20|vendor-maju-jaya
```

Validation rules:
- `amount_sen` integer sen; `quantity` > 0; `scope` ∈ parts_only/installed/labour_only.
- **Policy v1 eligibility** (enforced at query time by the evidence engine; the `status` column should be `eligible` only after review): the dataset must retain ≥5 observations from ≥3 independent `source_group`s within 180 days per (category, model, scope, region) to produce a range — the engine computes this; import must not fabricate entries to reach it.
- `source_group` = one independent vendor/invoice/publication. Multiple rows from the same invoice share one group (de-duplicated by the engine).
- Distinguish asking prices from completed transactions in `evidence_note`; never mix parts-only with installed cost.
- `duplicate_key` must be deterministic (see example) so re-imports upsert instead of duplicating.
- `status` = `pending` until reviewed by the lead; `rejected` rows are excluded by RLS automatically.

## 3. Admin import workflow

1. Collect sources with documented permission/consent; redact personal data; record provenance.
2. Fill the CSV; run the validation checklist above.
3. Generate INSERT statements (or a `COPY` script) with explicit column lists; wrap in a transaction; upsert on `duplicate_key` for `price_references`.
4. Run in the **staging** project first; spot-check with the app (vehicle detail page shows rules; Verify shows evidence); then apply to production in a reviewed change.
5. Record the import (date, row counts, source categories) in `docs/DECISIONS.md`.

## 4. Synthetic fixtures

Test/demo fixtures live only in `tests/` and are labelled synthetic in any UI that renders them. Never insert fictional market values into staging/production reference tables.

## 5. Coverage honesty

Import only categories/models actually collected. Missing categories remain "insufficient evidence" in the product — that is the designed behaviour, not a defect.
