# RodaLens — Final release & deployment evidence

**Date:** 2026-12-08 · **Deployed commit:** `3bebdd4` (main) · **Status: DEPLOYED, publicly accessible, critical smoke tests passing.**

## Deployment

| Item | Value |
|---|---|
| Public URL | https://rodalens-pia7gfmm9-nabil-fn-projectsnlfn.vercel.app |
| Project | `rodalens` (Vercel, team nabil-fn-projectsnlfn) |
| Deployed from | `main` @ `3bebdd4` (merge chain: fix/pre-deployment-audit → develop `74c32dd` → main) |
| Region | sin1 (Singapore) |
| Protection | SSO protection disabled via API — publicly accessible without a Vercel account |
| Env vars (production) | NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, APP_URL, AI_PROVIDER=ilmu, AI_API_KEY (secret), AI_MODEL |

## Critical smoke results (all PASS, on the deployed URL)

| Check | Result |
|---|---|
| Public landing | 200, HTML served |
| Health | 200 |
| Registration | 201 (rate-limit envelope verified when limits hit — correct behaviour) |
| Login (email+password) | PASS (browser flow, session established) |
| Vehicle creation | 201 via API |
| Mileage tracking | 201, read-back exact |
| ILMU extraction | 200 — 3/3 items, total RM217.00 (synthetic fixture) |
| Ask RodaLens | visible grounded answer on deployed env |
| Comparison | correct lowest-quote + sen delta (2000) |
| CSRF | 401/403 on evil-origin mutation |
| Unauthenticated API | 401 envelope with requestId |
| PWA | manifest 200 (public after middleware fix), sw.js 200 |
| Mobile nav 375px | More sheet opens/navigates |
| Fix deployed | middleware PWA-asset allowlist (`c7378ec`) |

## Deployment fixes made live

1. Vercel SSO protection disabled (deployments were behind Vercel Authentication by default).
2. Middleware allowlist extended for PWA assets (manifest/sw/icons/offline) — they were being redirected to /login.
3. APP_URL set to the deployed URL; redeploys include the fix.

## Known limitations at launch

1. **ILMU key not rotated** — owner accepted the risk on the record; rotation remains strongly recommended.
2. **Supabase built-in email rate limits** (a few confirmation emails/hour) — judges signing up simultaneously may need to wait or use existing demo credentials. Custom SMTP is the post-deadline fix.
3. Email confirmation is enabled: sign-ups receive a confirmation email; on staging test accounts confirmation was admin-applied.
4. Vehicle list unpaginated (fine for pilot-scale data).
5. Physical-device PWA installs NOT tested (instructions provided; do not claim device-tested).
6. Evidence: single source group → insufficient-evidence ranges by design.

## Judge instructions (copy into submission)

1. Open the application URL. Click **Create an account** — or sign in with the demo account provided in the submission notes.
2. **My Garage** → add a vehicle (e.g. Honda City, 2024) → record mileage (scan a dashboard photo or type it).
3. **Verify** → upload a quotation photo (tick the consent box) or enter lines manually → review extracted items → confirm → see sourced price evidence or honest "insufficient evidence".
4. **Compare quotations** → select 2+ confirmed quotes → side-by-side sen-exact comparison.
5. **Repair** → accept items → progress the session → **Protect**: enter the final invoice, review matched/changed/added items, close the repair — history updates exactly once.
6. **History & Passport** → chronological timeline → Export PDF.
7. **Ask RodaLens** → vehicle-aware grounded Q&A with source links.
8. **Expenses & Budget** → recorded spend, categories, planning horizon.
