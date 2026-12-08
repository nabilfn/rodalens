# Pre-deployment bug register

**Branch:** `fix/pre-deployment-audit` · **Baseline:** develop @ `d27f666` · All fixtures synthetic/labelled. Owner-reported issues will be appended verbatim when supplied.

| ID | Sev | Feature | Symptom | Root cause | Fix | Regression test | Status |
|---|---|---|---|---|---|---|---|
| BUG-01 | P2 | Odometer | Future-dated readings (e.g. 2027-06-01) accepted as confirmed history | No date validation in `addOdometerReading` | Reject dates > today+1d (KL timezone grace) with actionable error | `odometer.test.ts → rejects future-dated readings` | FIXED + VERIFIED (unit + e2e probe) |
| BUG-02 | P3 | Odometer | Identical same-day reading stored twice on double-submit | No dedupe on insert | Identical (km, observed_at) returns existing row instead of inserting | `odometer.test.ts → duplicate protection` | FIXED + VERIFIED |
| BUG-03 | P2 | Expenses | "This month/year" filters showed records from future periods (no upper date bound) | Filter built only `from`, `to` left undefined | Month/year presets now set explicit `to` bound | `audit-expenses-vault.spec.ts` (Boundary A visible, Boundary B absent) | FIXED + VERIFIED (e2e) |
| BUG-04 | **P1** | Repair/Protect | Concurrent double-close: loser returned 409 "Transition failed… reload and retry" — advice that could never succeed (session already closed), and under an even tighter race the loser could throw mid-flow after performing duplicate-protected writeback | Status check ran before idempotency check; transition stale-conflict surfaced raw to the retrying loser | Idempotency checked first; already-closed same-reconciliation path returns 201 `alreadyClosed`; transition CONFLICT under race verified as idempotent success | `audit-concurrent.spec.ts` (parallel accepts + closes; exactly one service record) | FIXED + VERIFIED (e2e race) |
| BUG-05 | P3 | Test infra | Live Ask-eval made default CI non-deterministic (LLM phrasing variance) | Fuzzy assertions over a live provider | Eval now opt-in (`ASK_EVAL_LIVE=1`); default suite deterministic | suite run | FIXED |
| BUG-06 | P2 (usability) | Maintenance | Sidebar "Maintenance" linked to a "coming in v1.1" placeholder | **Evidence reconciliation:** placeholder introduced in `094c6b0` (wave 0/1 scaffold) and replaced with the real implementation only in `c14ba3f` (RC audit round). So this was a **genuine single discovery, first reported in the RC round — not a regression and not a duplicate**. The RC report's phrasing "found last round, verified again" was imprecise; the earlier reference was to the *placeholder route scaffolds* being a known wave-0 practice, not a prior fix. All wave commits between 094c6b0 and 91b581d shipped with the placeholder live (no regression occurred). | Real page rendering sourced reminders with provenance + estimates labelling (c14ba3f) | visual matrix + nav-after regression | FIXED (c14ba3f) — classification corrected here |

| BUG-07 | P2 | Odometer | **Follow-up round:** concurrent identical odometer readings produced 3 duplicate rows (serial dedupe cannot win true races) | DB lacked a uniqueness constraint | Migration 0007: cleanup + unique index (vehicle_id, km, observed_at); service uses upsert; lost-race fetches winner | `audit-atomicity.spec.ts → dedupes to one row` (3 concurrent → 1 row) | FIXED + VERIFIED |
| BUG-08 | P1 (prod-only) | Prerendering | **Follow-up round:** `next build` + `npm run start` showed "unstable value Date.now() while prerendering" on /app — prod prerender instability absent in dev | Home/Budget/Expenses/Maintenance/Passport compute per-request dates without a dynamic escape hatch | `await connection()` added to the five date-dependent server pages | `audit-prod.spec.ts` (full journey on production build, zero console errors, zero 5xx) | FIXED + VERIFIED |
| BUG-09 | P3 (scalability) | Garage | Vehicle list unpaginated — 125 fixtures made the page ~12k px tall and slow | No pagination on the list | Documented as a known limitation (real owners have few vehicles; pagination deferred) | noted | OPEN (documented, low practical impact) |

## Not reproducible / verified as correct

- Deep-link `?next=` after login: works (client-side redirect observed after settle; earlier capture raced navigation).
- Zero-km first reading: valid (earlier 409 was test ordering, not product).
- Double-confirm of a confirmed quote: clean 409 CONFLICT, never 500.
- XSS via service description / vehicle names: escaped, script never executes.
- Budget contribution 0/negative/huge: page renders, no crash.
- Passport PDF: real %PDF body, `no-store`, correct filename.
- Concurrent accepts: idempotent same-snapshot or documented 409; never two snapshots.
- SVG upload: 415 rejected at API; cross-owner download 401.
- Vehicle-cookie hygiene: foreign/stale/archived cookie falls back cleanly; logout clears selection.
- Mobile More sheet: opens, navigates, closes via backdrop/Escape; no keyboard trap.
