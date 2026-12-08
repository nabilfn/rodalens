# Pre-deployment coverage matrix

**Environment:** local dev server (production-mode build verified separately) against authorised staging DB (Supabase `flhuldoorqvnporzsayh`), disposable accounts A/B, synthetic labelled fixtures only. Date: 2026-12-08. Commit: `fix/pre-deployment-audit` head.

| Route / action | Scenario | Expected | Actual | Status |
|---|---|---|---|---|
| `/` landing | render, CTAs | renders, links work | e2e + screenshot | PASS |
| `/login` wrong password | actionable error, no enumeration | generic invalid message | e2e assertion | PASS |
| `/login?next=` deep link | redirect after login | lands on requested page | e2e (settled) | PASS |
| `/signup` | (covered by live auth API earlier; UI form shared with login) | — | NOT RUN this round (UI shared) | PARTIAL |
| Logout → login same browser | no stale vehicle/context | clean reload | e2e | PASS |
| `/app` Home | metrics vs DB; empty + populated | matches records | e2e screenshots + service tests | PASS |
| Vehicle switcher | foreign/stale/archived cookie | fallback, no leak/crash | e2e | PASS |
| `/app/garage` add/edit/archive | CRUD + archive fallback | works | e2e | PASS |
| `/app/garage/[id]` foreign id | clean not-found | 404-style page | e2e | PASS |
| Odometer add | future date | rejected | unit + e2e probe | PASS (BUG-01 fixed) |
| Odometer add | duplicate same-day | returns existing | unit | PASS (BUG-02 fixed) |
| Odometer add | decimal/huge/zero/equal/backwards | schema/constraint enforcement | unit + e2e | PASS |
| Odometer scan | consent gate + live ILMU | no consent → 400; clear ODO read | unit (live smoke) | PASS |
| `/app/verify` upload | SVG/oversize/magic bytes | 415 rejected | unit + e2e | PASS |
| Verify draft→confirm | totals reconciliation; double-confirm | 200 then clean 409 | e2e | PASS |
| Evidence engine | thresholds/scope/region/dedupe | deterministic policy v1 | 14 unit tests | PASS |
| `/app/compare` | <2 quotes | 400 VALIDATION_ERROR | e2e | PASS |
| `/app/compare` run | matching + deltas + scope warning | deterministic | 5 unit tests | PASS |
| `/app/repair` lifecycle | quote→accept→progress→invoice→reconcile→close | full journey | lifecycle e2e | PASS |
| Accept idempotency | same key retry | same snapshot | e2e | PASS |
| Accept mismatched payload | same key, different body | 409 | e2e | PASS |
| Concurrent accepts | 2 parallel | 201+409 or same snapshot | race e2e | PASS |
| Concurrent closes | 2 parallel | 201+201 idempotent; one service record | race e2e | PASS (BUG-04 fixed) |
| Close retry after success | same key | alreadyClosed, no dup | lifecycle e2e | PASS |
| Cross-owner vehicle/quote/session/invoice/doc access | A↔B via REST + DB | 404/403/401 | live checks + e2e | PASS |
| `/app/protect/[bogus]` | clean not-found | no crash | e2e | PASS |
| `/app/maintenance` | rules render, unknown/due states | sourced provenance | e2e + screenshot | PASS |
| `/app/expenses` | month/year boundaries | bounded filters | e2e (BUG-03 fixed) | PASS |
| Expenses accounting | dedup, never-RM0-unknown, cost/km | documented treatment | 6 unit tests | PASS |
| `/app/budget` | horizon/contribution edges | no crash, honest unpriced | e2e + 5 unit tests | PASS |
| `/app/documents` | upload SVG reject; cross-owner download | 415 / 401 | e2e | PASS |
| Passport PDF | real PDF, no-store, filename, pagination | parsed PDF ≥2 pages for 60 events | 3 unit tests | PASS |
| `/app/settings` | all actions functional | no dead controls | review + build | PASS |
| `/app/ask` | 8-case live eval | 16/16 checks | live eval (opt-in) | PASS |
| Ask citations | allowlist validation; no foreign leak | enforced | 4 unit tests | PASS |
| XSS | service description payload | escaped, never executes | e2e | PASS |
| CSRF | cross-origin mutation | 403 | e2e | PASS |
| Rate limiting | budget exhaustion → 429 | durable Postgres counters | e2e + live | PASS |
| PWA | manifest/SW/offline/no private cache | verified content + network-only paths | e2e | PASS |
| A11y | labels, alt, button names, keyboard, chip labels | no violations found | e2e audit | PASS |
| Unauthenticated API | 401 envelope with requestId | enforced | e2e | PASS |
| Signup UI (browser) | end-to-end via form | — | NOT RUN (uses live auth API coverage) | PARTIAL |
| Physical device install | iOS/Android | — | requires deployed HTTPS | NOT RUN (documented) |
| Vercel deploy | staging | — | ON HOLD by owner | BLOCKED |
