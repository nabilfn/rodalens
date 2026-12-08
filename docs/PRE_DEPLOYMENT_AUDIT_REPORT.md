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

See `docs/PRE_DEPLOYMENT_BUG_REGISTER.md`. Summary:

| Severity | Found | Fixed | Verified |
|---|---|---|---|
| P0 | 0 | — | — |
| P1 | 1 (concurrent close conflict trap) | 1 | 1 (race e2e, exactly-once writeback) |
| P2 | 3 (future odometer dates, expense period bounds, maintenance placeholder [prior round]) | 3 | 3 |
| P3 | 2 (duplicate readings, flaky live eval in CI) | 2 | 2 |

No P0 security, data-integrity, wrong-financial-total, or broken-core-journey defects found.

## 4. Verification evidence

- **Functional:** 8 new audit e2e specs (vehicle-cookie hygiene, odometer edges, quote double-confirm, expenses boundaries + vault isolation + XSS, budget edges + passport PDF, auth deep-link/logout, concurrent mutations, a11y, compare validation, PWA) — all PASS.
- **Regression:** 127+1 → 133+2 unit tests (new regression tests for every fix); e2e totals now 108 passed / 1 tracked-skip / 0 failed.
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
