# Test evidence

Recorded 2026-12-06. Solo development. Commands and outcomes below are actual runs on Node v25.7.0 (macOS arm64) unless marked otherwise. No results are claimed that were not executed.

## Automated checks (executed — latest run 2026-12-07, live staging configured)

| Command | Last result | Notes |
|---|---|---|
| `npm run lint` | PASS — 0 errors, 0 warnings | ESLint over `src` and `tests` |
| `npx tsc --noEmit` | PASS | strict TypeScript |
| `npm test` (Vitest 4) | PASS — 12 files, 83 tests | incl. 6 ILMU adapter tests (mocked fetch) |
| `npm run build` | PASS | Next.js production build |
| `npm audit` | PASS — 0 vulnerabilities | vitest@4 upgrade |
| `npm run test:e2e` (Playwright) | **PASS — 5 passed, 1 skipped** (tracked two-account UI automation) | against live staging via dev server; supabase env + disposable test account |

### Unit test breakdown (corrected 2026-12-07 from actual Vitest output — was 66, then 70, now 77 after origin tests)

- `evidence-engine.test.ts` (14): eligibility thresholds (5 obs / 3 source groups / 180 days), scope/brand/region exclusions, observed min/max/median, quantity normalisation, no fabricated ranges on insufficient evidence.
- `validation.test.ts` (10): vehicle schema strictness incl. unknown-field rejection, upload guardrails (size/MIME), magic-byte sniffing incl. HTML/exe rejection, sen money helpers.
- `reconciliation.test.ts` (10): matched/changed/added/removed/ambiguous classification, part-number identity precedence, duplicate-line ambiguity, signed deltas reconcile to net difference, clarification-not-accusation wording.
- `accept-quote.test.ts` (9): immutable snapshot contents, cross-quote line rejection, stale expectedStatus conflict, snapshot-pointer conflict, cross-owner 404 (5 accept + 4 transition cases).
- `maintenance.test.ts` (7): due logic — distance/time/both/ok/upcoming/unknown; provenance exposed; latest confirmed reading used.
- `odometer.test.ts` (5): backwards readings rejected unless correction; corrections require note; latest reading is chronological not max; cross-owner → 404.
- `state-machine.test.ts` (5): documented transitions; cancellation only pre-work; regressions rejected.
- `envelope.test.ts` (4): documented error codes → statuses; internal error details never leak; Zod issues mapped to fields; `no-store` on responses.
- `quote-totals.test.ts` (4): sum(lines)+adjustment=total reconciliation incl. negative adjustments.
- `ai-adapter.test.ts` (2): unconfigured adapter throws `AiUnavailableError`; extraction output schema validation (negative money, >50 lines rejected).
- `origin.test.ts` (7): same-origin allowed; non-browser allowed; cross-site rejected; unrecognised origin rejected; APP_URL host allowed; request-host match allowed; lookalike origin rejected.

Correction note (2026-12-07): the earlier version of this file counted `accept-quote.test.ts` as 5 tests, totalling 66. Actual suite output shows 9 in that file → **70 total**, 10 files, all passing. The fixme/skip inventory below is unchanged.

## Verification checklist blocked on credentials (NOT RUN here)

Requires a non-production Supabase project. Execute before any real-user pilot:

1. `npx supabase db push` applies `0001_init.sql` cleanly.
2. Sign up two accounts A and B.
3. A creates a vehicle (UI or `POST /api/v1/vehicles`); A reads it back.
4. B `GET /api/v1/vehicles/{A's vehicle id}` → 404 (not enumerable).
5. B `PATCH`/odometer/services calls against A's ids → 404; no write occurs.
6. Unauthenticated `GET /api/v1/vehicles` → 401; `/app/*` redirects to `/login`.
7. Storage: B cannot read/download objects under `owner/{A}/…`; upload via service path only.
8. Immutability triggers: `UPDATE quotes SET state='draft' WHERE state='confirmed'` as a client → rejected.
9. Duplicate accept retry with same idempotency key returns original snapshot; mismatched payload → 409.
10. Close retry → no duplicate service records (check `service_records` count).
11. Mobile viewport walkthrough (375px) of garage → verify → repair → protect journey.

## Known gaps in automated coverage

- Service-layer DB interactions are tested against an in-memory query mock (`tests/unit/helpers/supabase-mock.ts`), not live Postgres; RLS itself is only exercised in the checklist above.
- No e2e run of the full journey with a real database yet (skipped without credentials, marked `test.fixme` for the two-account isolation flow).
- AI extraction path has interface/schema tests only; no provider is wired (documented limitation, manual entry is the working path).


## Live staging verification (2026-12-07, project flhuldoorqvnporzsayh — non-production)

Executed via Supabase CLI (`db push`, `db query`), REST with real JWTs for disposable accounts A and B, and the Storage API. All values below are observed results.

### Environment
- Node v25.7.0 local (CI pins Node 22 LTS); Supabase CLI 3.5.0; migrations 0001–0004 applied (`db push --remote --yes`).

### Migration application — three real defects found and fixed
1. `repair_sessions`/`quotes`/`invoices`/`approval_snapshots`/`documents` lacked `unique (id, owner_id)` — composite FKs failed (SQLSTATE 42830). Fixed in 0001.
2. Standard grants missing — `42501 permission denied` for authenticated role despite correct RLS policies. Fixed in migration `0004_standard_grants.sql`.
3. `documents` storage bucket row not created by 0001 (storage schema timing). Fixed idempotently in `0003_documents_bucket.sql`.

### Live checklist results (all PASS unless noted)

| # | Check | Method | Result |
|---|---|---|---|
| 1 | Migration applies cleanly | CLI db push | PASS (after fixes above) |
| 2 | 17 public tables exist | schema dump + REST probe | PASS |
| 3 | Auth: signup, email-confirmation, login, session | REST auth API (disposable accounts) | PASS |
| 4 | A creates vehicle via REST as session user | REST + JWT | PASS (201) |
| 5 | B cannot read A's vehicle | REST with B JWT → 0 rows | PASS |
| 6 | B cannot modify/delete A's vehicle | PATCH/DELETE with B JWT → 204 no-op, data unchanged | PASS |
| 7 | B cannot spoof A's owner_id | insert with A's owner_id → 403 RLS | PASS |
| 8 | Unauthenticated reads blocked | REST without JWT → 401/42501 | PASS |
| 9 | Immutable confirmed quote: UPDATE/DELETE | REST as owner → P0001 trigger rejection | PASS |
| 10 | Snapshot immutable | PATCH → P0001 | PASS |
| 11 | Accept idempotency: duplicate `operation_requests` key | second insert → 23505 unique violation | PASS |
| 12 | Close writeback duplicate protection | second `service_records` insert with same `source_invoice_line_id` → 23505; count stays 1 | PASS |
| 13 | Reference tables: client writes blocked | INSERT as authenticated → 403 | PASS |
| 14 | DB constraint: negative km rejected | check constraint 23514 | PASS |
| 15 | Composite same-owner FK: B session on A's vehicle | insert → 23503 | PASS |
| 16 | Session pointer integrity: active_quote_id must be confirmed same-session quote | PATCH → P0001 | PASS |
| 17 | Storage: private bucket owner-scoped | A upload OK; B read → 404; B upload into A folder → 403 AccessDenied; signed URL fetch 200 | PASS |
| 18 | Rate limiter live | RPC `check_rate_limit` ×3 → allowed/allowed/blocked with retry_after 160s | PASS |

### E2E (Playwright, live staging)
- 5 passed: landing, unauthenticated redirect, health, unauthenticated API 401 envelope, authenticated vehicle create/read + cookie-less context isolation (401).
- 1 skipped (tracked): full two-account UI automation — cross-owner behaviour itself is proven by live checks 5–7, 15.
- Two genuine defects fixed during e2e: middleware redirected API calls to `/login` (now typed 401 envelope) and dynamic route slug conflict (`[vehicleId]` vs `[id]`) broke the dev server.

### ILMU AI extraction — live evaluation (synthetic, labelled)
- Provider: ILMU (api.ilmu.ai, vision model `ilmu-vision-v1.3`), OpenAI-compatible chat completions, structured JSON mode. Connectivity verified with real requests (200).
- Sample: 1 synthetic quotation image (clearly labelled fixture; ground truth: 3 line items, SST adjustment, known total). Results: documentKind correct; 3/3 labels, quantities, unit and line totals exact; totalSen exact (21942); adjustment initially null → prompt fix (taxes/discounts never line items) → adjustment 1242 exact and `sum(lines)+adjustment == total` reconciles.
- Recorded limitations: n=1 synthetic sample; NOT an accuracy claim. Real consented samples required per docs/AI_AND_PRICING.md before any accuracy statement.
- Adapter behaviour tested with mocked fetch: compliant request construction (model, json_object, image part, untrusted-data instruction), malformed JSON → reviewable error, total mismatch → warning (never silently corrected), 401 → no retry, 503 → one bounded retry, unconfigured → honest failure.


## Final validation round (2026-12-07, commit history through 6c3b229+)

### Full-lifecycle e2e (new, live staging)
`tests/e2e/lifecycle.spec.ts` — vehicle → odometer (incl. backwards-reading 409) → prior service → quote draft → confirm (totals reconciliation) → accept with idempotency (retry → same snapshot; mismatched payload → 409) → transitions approved→in_progress→work_completed → invoice confirm → reconcile (zero delta, all matched) → reconciliation confirm → close with service writeback + odometer → close retry (no duplicate records) → service history contains exactly one document-supported record → second-account isolation 401. **PASS**

Security e2e (`zz-security.spec.ts`): cross-origin mutation → 403; cross-site fetch metadata → 403; rate limiter budget exhaustion → 429 RATE_LIMITED after budget consumed. **PASS**

Infrastructure fixes made during this round (all real defects):
- Confirmed quotes were completely immutable — blocked the app's own draft→confirmed transition. Fixed with conditional triggers (migration 0005, `WHEN (old.state <> 'draft')`).
- `confirmQuote` did not advance the session draft→quoted (accept then always 409'd). Fixed via shared state service.
- `closeSession` selected reconciliation without `owner_id` column → false NOT_FOUND. Fixed.
- `GET /api/v1/quotes/{id}/lines` added (owned read needed by accept flow and e2e).
- Trusted-origin checks were missing on vehicles/quotes/invoices/sessions/odometer/services mutations → added to all.
- Rate limiting was absent on quote/invoice write paths → wired (`confirm` bucket).
- e2e auth infrastructure: setup-project storageState reuse; anon-context isolation with explicit `storageState: undefined`.

### ILMU evaluation (12 synthetic docs)
See `docs/AI_EVALUATION.md`. Headline: 28/28 line detection, 27/28 line totals, 12/12 adjustments, 10/10 grand totals on readable docs; smudged-amount integrity fixed (model no longer invents unclear amounts — returns null + warnings).

### Curated data
Honda City 1.5 GN2 (MY) official maintenance schedule imported to staging (7 verified rules, 7 eligible published-price references, single source group — Verify honestly reports insufficient-evidence ranges until independent sources are collected). End-to-end verified: reminders show `due` with sourced provenance.

### Visual QA
15/15 screenshots at 375px and 768px across landing/login/app/garage/verify/repair/protect: no horizontal overflow, working bottom nav, readable hierarchy. Disposable test fixtures cleaned from staging afterwards.
