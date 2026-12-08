# Pre-deployment deep audit report

**Branch:** `fix/pre-deployment-audit` · **Baseline:** develop `d27f666` · **Final:** this branch head · **Date:** 2026-12-08 · **Mode:** release HOLD, exploratory QA + remediation.

## 1. Release hold status

- Armed Vercel deployment poller: **stopped** (no vercel processes remain; device-login attempt cancelled).
- `vercel.json` only disables `main` git-deployments; **no project is linked on Vercel, nothing is deployed, and no deployment automation is armed.** The only residual external risk is the owner completing a Vercel login + manual deploy — none of which is automated from this repo now.
- No push of this branch has been made; deployment requires fresh owner authorisation.

## 2. Environment & baseline

- Node v25.7.0, Next.js 16.5.0, dev server exercised against authorised staging Supabase (`flhuldoorqvnporzsayh`, non-production). Two disposable accounts (A/B). Synthetic fixtures only.
- `.env` loading verified: `.env.local` used by dev; `ILMU_BASE_URL` platform variable deliberately NOT consumed (adapter uses documented endpoint; found and fixed in a prior round).
- Secret scan: clean (tracked files + history). ILMU key rotation remains an owner blocker.

## 3. Defects found and fixed

See `docs/PRE_DEPLOYMENT_BUG_REGISTER.md`. Summary across the initial round + follow-up round:

| Severity | Found | Fixed | Verified |
|---|---|---|---|
| P0 | 0 | — | — |
| P1 | 2 (concurrent close conflict trap; production prerender instability on /app) | 2 | 2 (race e2e; production-build journey with zero console errors/5xx) |
| P2 | 5 (future odometer dates, expense period bounds, maintenance placeholder, odometer concurrency dupes, nav dual-active/duplicate icons/focus overlap [NAV-001..003 counted as one usability defect group]) | 5 | 5 |
| P3 | 3 (duplicate readings, flaky live eval in CI, unpaginated vehicle list) | 2 | 2 (pagination OPEN, documented) |

**NAV-001/002/003 (owner-reported):** reproduced with before-screenshot (Home + My Garage simultaneously active on /app/garage, same house icon used for both); fixed with segment-aware matching (`/app` exact-only, longest-prefix for deeper routes), a distinct garage glyph, and inset focus outlines (`outline-offset: -2px` — accessible focus indicators preserved). After-state: exactly one active item on all 12 routes (14 nav regression tests + after-screenshots). Mobile bottom nav and More sheet verified separately.

**BUG-06 evidence reconciliation (owner query):** the Maintenance placeholder was introduced in `094c6b0` and fixed in `c14ba3f`. It was a genuine single discovery in the RC round — **not a regression and not a duplicate**; the RC report's wording ("found last round, verified again") was imprecise and has been corrected in the register.

**Concurrency/atomicity review (8 operations):** quote confirm (one 200, clean 409s), accept (idempotent snapshots), transitions (exactly one winner, no state skips), document uploads (unique ids, no orphans), rate limiting (counts under concurrency), close (idempotent after BUG-04 fix), odometer (BUG-07 fixed with DB-level uniqueness), writeback (exactly-once). Constraints verified via migration 0007; application races verified with parallel-request e2e probes.

**Production-mode verification:** `next build` + `npm run start` (port 3100) — full lifecycle journey, all module pages, zero console errors, zero pageerror, zero 5xx, no hydration warnings; PWA + security spot-checks pass on the production build. (This validates the production build locally; Vercel-specific behaviour remains NOT RUN.)

No P0 security, data-integrity, wrong-financial-total, or broken-core-journey defects found.

## 4. Verification evidence

- **Functional:** 8 new audit e2e specs (vehicle-cookie hygiene, odometer edges, quote double-confirm, expenses boundaries + vault isolation + XSS, budget edges + passport PDF, auth deep-link/logout, concurrent mutations, a11y, compare validation, PWA) — all PASS.
- **Regression:** 130 tests (128 passed + 2 honest skips: live ILMU eval opt-in, two-account UI automation); e2e totals 108 passed / 1 tracked-skip / 0 failed; production-mode journey suite added.
- **Security:** cross-owner REST/DB/storage probes re-verified live; CSRF 403; rate-limit 429; unauthenticated 401 envelope; SVG/magic-byte rejection; secret scan clean.
- **Visual/a11y:** 71/71 matrix re-run plus explicit a11y assertions (labels, alt text, button names, keyboard traversal without traps, status chips carry text not colour alone).
- **Deterministic CI:** live-provider eval made opt-in (`ASK_EVAL_LIVE=1`) after observing run-to-run LLM variance; Ask RC evaluation (16/16) remains recorded in `docs/AI_EVALUATION.md` as evidence, with sample-size caveats.
- **Production-mode build:** `next build` passes (this is not a Vercel-specific claim).

## 5. Honest limits of this audit

- Signup UI browser flow not exercised this round (auth API covered live earlier; form shared with login).
- Physical-device PWA install, Vercel-only behaviours, and deployed-URL checks: NOT RUN (deployment on hold).
- Ask evaluation sample (8) is synthetic and small; no accuracy generalisation.
- No independent human verification performed — all browser work was agent-driven.

## 6. Verdict

**READY FOR OWNER UAT (deployment remains on hold).** All P0/P1 defects fixed and verified; P2/P3 fixed or documented. Release may resume only with fresh owner authorisation, after the owner UAT checklist below and key rotation.

## 7. Owner acceptance steps

1. Review `docs/OWNER_UAT_CHECKLIST.md` on staging (after authorising deployment) or the local dev server.
2. Rotate/revoke the old ILMU key; supply/test replacement.
3. Authorise: push of this branch, merge to develop, and staging deployment (fresh approval required).
4. Approve pilot protocol before any real-user data collection.
