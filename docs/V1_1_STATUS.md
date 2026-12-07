# v1.1 status

**Branch:** `feature/v1.1` · Baseline `9269410` · Head: see git log. All 9 features + D01 redesign implemented across waves 0–4.

## Feature status

| ID | Feature | Status | Evidence |
|---|---|---|---|
| F01 | Smart vehicle dashboard | PASS | Driving-rate rule (≥14d, corrections excluded) unit-tested (5 tests); estimated next-service date; recorded spend counts document-supported records exactly once; vehicle-led Home e2e screenshot |
| F02 | Compare quotations | PASS | Migration 0006 `comparisons`; deterministic matching (identity+compatibility), mixed-scope ambiguity flags, side-by-side sen deltas vs cheapest (fact, not recommendation); 5 unit tests incl. cross-owner/cross-vehicle rejection; e2e visual |
| F03 | AI odometer scanner | PASS | Dedicated ILMU vision schema; live smoke passed (84532 read, Trip A ignored); unreadable → null + warnings (never invented); consent-gated endpoint with guardrails+rate limit; camera capture UI with editable confirmation and correction flow; 3 tests |
| F04 | Expense intelligence | PASS | Documented accounting: writeback counted once, quotes never spend; category/month tables; cost-per-km only with confirmed span; 6 unit tests |
| F05 | Private document vault | PASS | Unified list, guarded upload (no AI on upload), 5-min signed URLs, linked-record-aware deletion (file removed, financial history intact), orphan cleanup on metadata failure |
| F06 | Installable PWA | PASS | manifest + original SVG icons (any+maskable); conservative SW caching ONLY public static + offline page — network-only for /app, /api, supabase; offline page; registration HTTPS-only |
| F07 | Ask RodaLens | PASS | Grounded retrieval (odometer/rules/services/expenses) with REF allowlist citations; invalid citations dropped; insufficient-data honesty (ILMU not called); BM/EN; safety contract; ephemeral history; rate-limited; 6 tests |
| F08 | Passport + PDF | PASS | Chronological timeline with provenance chips; pdf-lib export (no-store, rate-limited, privacy defaults, explicit non-certification disclaimer); real PDF verified in tests |
| F09 | Budget planner | PASS | Time/distance precedence; curated median vs published-price labelling; unpriced never RM0; editable contribution with shortfall/surplus; 5 unit tests |
| D01 | Complete redesign | PASS | New shell (grouped sidebar IA, vehicle switcher, mobile More sheet), tokens v2 (canvas/obsidian/volt + semantic soft tones), editorial landing, page-header system, guided Verify (3-step), Repair next-action cards, Protect integrated; visual matrix 71/71 at 1440/1024/768/375/320 |

## Test totals at gate

- Unit: 117 passed + 1 skipped (ILMU eval needs key; skip is honest) — includes 12-doc extraction eval
- E2E: 9/9 functional (lifecycle, security, smoke, visual-baseline) + 71/71 visual matrix — all against live staging
- Build: pass · Lint: clean · tsc: pass · npm audit: 0 vulnerabilities

## Known gaps / not claimed

- Odometer scanner accuracy: small synthetic sample only — not an accuracy claim.
- PDF is single-page (truncates beyond ~1 page of events with an explicit note) — multi-page layout is a documented follow-up.
- Ask evaluation: grounding tests are mocked-provider; live Ask answers exercised manually, formal eval set pending.
- PWA installation tested only via manifest validity + SW strategy review; real-device install pending deployed HTTPS URL.
- Hosted staging deployment + pilot remain owner gates (unchanged from v1.0 report).
