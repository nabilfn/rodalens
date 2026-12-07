# Live integration plan

Created 2026-12-07 after baseline reconciliation (`docs/IMPLEMENTATION_STATUS.md`). Ordered tasks with owners, blockers and acceptance evidence. Gate key: PASS / FAIL / BLOCKED / NOT RUN.

## Current gate summary (2026-12-07)

| Gate | Status | Evidence |
|---|---|---|
| Local build/typecheck/lint | **PASS** | fresh run 2026-12-07, Node v25.7.0 |
| Unit tests | **PASS** 70/70 | Vitest, 10 files |
| Staging DB (migration, RLS, triggers, storage) | **BLOCKED** | no Supabase credentials in this environment — owner checklist below |
| Durable rate limiting | **NOT RUN** | to implement (task 3.1) |
| CSRF/origin checks | **NOT RUN** | to implement (task 3.2) |
| AI extraction (real provider) | **BLOCKED** | provider choice + key needed from owner (task 4) |
| Curated reference data | **BLOCKED** | needs permissioned real evidence (task 5) |
| Live journey e2e | **NOT RUN** | needs staging (task 6) |
| Staging deployment | **BLOCKED** | needs owner authorisation (task 7) |
| Pilot | **NOT RUN** | after all above |

## 1. Repository audit and evidence correction — DONE (2026-12-07)

- Phases 2–4 verified implemented via commits `a0a3bd3`, `08ef0fe`, `5a31e6a`; stale "NOT STARTED" status corrected.
- Test count corrected 66 → 70 (accept-quote file was miscounted; regenerated from actual output).
- Fresh gate run recorded; stale `.next` cache identified as cause of a transient typecheck error.
- Discovered: remote `main` has only the "first commit"; all phase work is local-only, unpushed (requires owner authorisation to push).

## 2. Staging database setup — BLOCKED on owner

**Owner checklist (exact, no secrets in chat):**
1. Create a non-production Supabase project (staging), region ap-southeast-1 recommended.
2. Auth → Providers: enable Email; Auth → URL config: Site URL = staging app origin, redirect = `<STAGING_URL>/auth/callback`. Decide email-confirmation ON/OFF for staging.
3. Put values into local `.env.local` (git-ignored) or Vercel staging env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `APP_URL`.
4. Either run `npx supabase link --project-ref <ref> && npx supabase db push` or paste `supabase/migrations/0001_init.sql` in the SQL editor; then confirm in this repo that it applied.
5. Create two disposable test accounts (A, B) via the signup UI.

**Then (agent, once env is configured):** apply verification per `docs/TEST_EVIDENCE.md` live checklist items 1–11, regenerate DB types (`npx supabase gen types typescript`), complete the fixme two-account Playwright isolation test, and record results here and in TEST_EVIDENCE with date/commit/environment.

## 3. Security hardening — agent, offline (in progress)

3.1 **Durable rate limiting** for uploads/extraction/confirm endpoints: atomic Postgres-backed counters (fixed-window, per-user + global budget, `429` + `Retry-After`), fail-closed when enforcement unavailable. Tests: concurrency, window expiry, cross-user isolation.
3.2 **Trusted-origin/CSRF checks** on state-changing cookie-authenticated endpoints: validate `Origin`/`Sec-Fetch-Site` against `APP_URL` allowlist; reject cross-origin with 403; tests for legitimate + forged requests.
3.3 Recheck upload guardrails (done: size/MIME/magic bytes/consent — 10 unit tests), log redaction, safe errors (done in envelope tests).
3.4 Middleware→proxy evaluation: keep `middleware.ts` (works on Next 16, warning only) until staging validates session handling; rename only as a low-risk maintenance change.
3.5 Dependency audit: `npm audit` on each gate run; fix material findings.

## 4. AI provider — BLOCKED on owner decision

No credentials; do not select or pay for a provider without consent. **Owner options to choose from** (config needed: server-side env only):
- Google Gemini (multimodal image+PDF, structured JSON output; `AI_PROVIDER=gemini`, `AI_API_KEY`, `AI_MODEL` e.g. a gemini flash model) — simplest for photo/PDF quotes.
- OpenAI (multimodal, structured outputs; `AI_PROVIDER=openai`, `AI_API_KEY`, `AI_MODEL`).
- Anthropic (multimodal via API; `AI_PROVIDER=anthropic`, `AI_API_KEY`, `AI_MODEL`).

Once chosen: implement adapter branch behind `getAiAdapter()`, explicit per-document consent, size/timeout bounds, one bounded retry, strict Zod validation, no logging of document content, evaluation sample per `docs/AI_AND_PRICING.md`. Unconfigured mode stays fully usable.

## 5. Curated data — BLOCKED on permissioned evidence

Provide: validated CSV import template + documented admin workflow (SQL, lead-run only) for `maintenance_rules` and `price_references`; pilot vehicles: one or two models (e.g. Honda City GN2) × common categories (engine_oil, oil_filter, air_filter, cabin_filter, brake pads, battery); sources must be permissioned/anonymised with dates, region, scope and independence checks. Synthetic fixtures labelled and never seeded into staging as if real.

## 6. Journey & UI QA — after task 2

Full 8-step journey on staging at 375px + desktop; fix defects found; a11y pass (labels, focus, contrast, targets).

## 7. Deployment & pilot — BLOCKED on owner authorisation

Staging deploy (Vercel) after tasks 2–4 gates; then real-user pilot per `docs/RELEASE_READINESS_REPORT.md` §8.
