# v1.1 Implementation plan

**Baseline:** `develop` @ `9269410` (verified: lint clean, tsc pass, 85/85 unit, build pass, all migrations ≤0005 applied to staging). Feature branch: `feature/v1.1`.

## Baseline audit findings (2026-12-07)

- All existing gates green (85/85 unit, 9/9 e2e, build). Secret scan: `.env.example` clean, history purged previously (rotation still unconfirmed by owner — key must not be used for new public deployments until rotated).
- Visual baseline captured at 1440/1024/768/375 for all 7 routes (`test-results/baseline/`).
- Confirmed defects matching the directive's critique: sparse 3-item sidebar (Protect hidden as a page), content column narrow with vast empty space at 1440, Verify leads with a paragraph instead of a workflow, no vehicle switcher or quick actions, no per-vehicle context, Protect detached from Repair journey, no Settings page, no Home distinct from Garage.

## Route inventory (current)

| Route | State | v1.1 target |
|---|---|---|
| `/` landing | minimal but honest | D01 editorial redesign |
| `/login`, `/signup` | functional | D01 polish |
| `/app` overview | basic lists | F01 Home dashboard |
| `/app/garage`, `/app/garage/[vehicleId]` | functional | F01 vehicle-led + D01 |
| `/app/verify` | functional, weak UX | D01 guided workflow + F02 entry |
| `/app/repair/[sessionId]` | functional | D01 status/step design |
| `/app/protect/[sessionId]` | functional | integrate into Repair journey + D01 |
| (none) | — | F02 `/app/compare`, F03 odometer scan (in Garage), F04 `/app/expenses`, F05 `/app/documents`, F07 `/app/ask`, F08 `/app/passport` + PDF export, F09 `/app/budget`, Settings `/app/settings` |

## Reusable assets

- Services: vehicles, odometer (corrections), service records (+documented writeback), maintenance reminders (rule engine), quotes (draft/confirm/totals), sessions (state machine, accept idempotency), invoices/reconciliation, AI adapter (ILMU vision + text models), evidence engine (policy v1), rate limiting, origin checks, upload guardrails.
- Migration 0001–0005 applied on staging; additive migrations only from here (0006+).
- Test infra: setup-project auth, session helpers, live-staging e2e, visual QA harness.

## Wave plan

| Wave | Deliverables | Gate |
|---|---|---|
| 0 (done) | Baseline audit + screenshots + this plan | existing lifecycle green |
| 1 | Design tokens + shared primitives; new shell (sidebar IA, vehicle switcher, quick actions); F01 dashboard; F03 odometer scan; F04 expenses; F05 vault | owner-scoped data + uploads verified |
| 2 | Verify guided redesign; F02 Compare; Repair/Protect redesign | full quote→close journey passes |
| 3 | F07 Ask; F08 Passport + PDF; F09 Budget; Settings | grounding/export/calc tests pass |
| 4 | F06 PWA; landing/auth polish; full regression + visual matrix; docs | release-candidate scorecard |

## Migration dependencies

- 0006: `comparisons` (F02), `expense_preferences`/`budget_settings` (F09/F04 persistence), `ask_sessions` if persistence opted in (default ephemeral — likely none needed), passport export log optional.
- All additive, owner_id-scoped, RLS-enabled, composite FKs to vehicles where applicable.

## Acceptance criteria

Per-feature acceptance in the directive §4–§12; tracked in `docs/V1_1_STATUS.md` with evidence links. E2E scenarios E01–E11 mapped to new/updated specs. Visual acceptance matrix at 5 widths re-run at each wave gate.
