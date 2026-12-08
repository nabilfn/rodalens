# v1.1 — Release approval & staging launch evidence

**Merge commit:** `586f275` (feature/v1.1 @ `13c43e6` merged into `develop`, no conflicts, no force-push) + follow-ups `bf1b817` (deploy runbook), `d745143` (pilot guide, demo checklist).
**Secret scan before push:** CLEAN (tracked files + full history + tracked-.env check). Key rotation status: **NOT confirmed** — the active staging key is still the formerly-local-only one; documented as residual risk with owner action open.

## Merged-implementation gates (local, pre-push)

| Gate | Result |
|---|---|
| Lint | PASS — 0 problems |
| Typecheck | PASS |
| Unit tests | PASS — 127 + 1 honest skip (one adversarial-eval matcher hardened: refusal-echo is safe behaviour) |
| Build | PASS |
| E2E functional | PASS — 93/93 (1 tracked-skip) |
| Visual matrix | PASS — 71/71 (from RC round) |

## Staging deployment status

- Vercel device-login initiated (code `NLJN-BSPM` at vercel.com/oauth/device) — **awaiting owner authorisation at the time of writing**.
- `vercel.json` (region sin1, main-deploy disabled), `.vercelignore` (env/test/docs excluded), and the full runbook (`docs/STAGING_DEPLOY_RUNBOOK.md`) are committed.
- Required preview env vars: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, APP_URL (=preview URL), AI_PROVIDER=ilmu, AI_API_KEY, AI_MODEL=ilmu-vision-v1.3.
- Supabase redirect to add: `<preview-url>/auth/callback`.

## Post-deployment gates (executed once URL exists — record results here)

- [ ] Health 200
- [ ] Signup/login/confirmation round-trip
- [ ] Full Playwright suite vs deployed URL
- [ ] ILMU extraction + Ask smoke on deployed env
- [ ] CSRF/rate-limit/RLS/storage isolation against deployed URL
- [ ] PWA: manifest 200, SW registration, offline page, no private caching
- [ ] Pilot access: staging reachable by authorised participant only (no public data)

## Known limitations at launch

1. ILMU key rotation unconfirmed (residual risk documented; rotate via ILMU dashboard).
2. Physical device install tests NOT performed (instructions in `docs/PILOT_ONBOARDING.md`; do not claim device-tested).
3. Pilot data collection blocked until protocol approved.
4. Single price source group → insufficient-evidence ranges by design.
