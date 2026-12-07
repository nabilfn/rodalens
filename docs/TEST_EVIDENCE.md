# Test evidence

Recorded 2026-12-06. Solo development. Commands and outcomes below are actual runs on Node v25.7.0 (macOS arm64) unless marked otherwise. No results are claimed that were not executed.

## Automated checks (executed — latest run 2026-12-07)

| Command | Last result | Notes |
|---|---|---|
| `npm run lint` | PASS — 0 errors, 0 warnings | ESLint (next config) over `src` and `tests` |
| `npx tsc --noEmit` | PASS | strict TypeScript (after clearing stale `.next` cache once) |
| `npm test` (Vitest 4) | PASS — 11 files, 77 tests | see breakdown; vitest upgraded to clear audit findings |
| `npm run build` | PASS | Next.js production build, all routes compile |
| `npm audit` | PASS — 0 vulnerabilities | vitest@4 fixed tinypool/mocker advisories |
| `npm run test:e2e` | 3 SKIPPED | no Supabase credentials in this environment (see below) |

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
