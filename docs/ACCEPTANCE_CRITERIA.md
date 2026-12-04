# Acceptance criteria and release gates
Mark each criterion PASS/FAIL/NOT RUN with actual evidence, commit, environment and date. Proposed criteria are not completed tests.

| ID | Observable acceptance |
|---|---|
| F1 | Signed-in user enters app; logged-out user blocked; owner A cannot read/write owner B vehicles, documents, quotes, snapshots or invoices even by direct API/storage requests. |
| F2 | Responsive shell, keyboard navigation, visible focus, error/loading/empty states; no production hardcoded demo totals. |
| G1 | Create/edit/archive vehicle, log readings with source/date, handle backwards readings with correction note, add/view manual service. |
| G2 | Known sourced interval shows due based on whichever of distance/time occurs first; no schedule/history shows unknown; no inferred precise mileage. |
| V1 | Valid photo/PDF or manual entry creates editable draft; unknown fields flagged, totals reconciled; invalid/oversize/unauthorised upload rejected. |
| V2 | Confirmed quote returns only comparable verified references or explicit insufficient evidence; all price math deterministic; no fabricated price/source. |
| V3 | History/schedule explanation links actual records, handles missing data and avoids diagnosis or unnecessary-repair conclusions. |
| R1 | Accept selected confirmed lines and explicit adjustment in immutable snapshot; same-owner checks and retry idempotency. |
| R2 | New version preserves previous snapshot; owner must accept replacement; invalid transitions rejected and conflicts recoverable. |
| P1 | Confirm invoice draft; compare to selected snapshot with matched/changed/added/removed/ambiguous, exact sen math, explicit mappings, no silent fuzzy matches. |
| P2 | Reviewed reconciliation and actual performed service lines required to close; unique linked service records and audit; retry does not duplicate. |
| S1 | AI failure, timeout, prompt injection, malformed JSON and unavailable evidence handled safely; manual flow works. |
| S2 | No secrets/PII in repository/logs; private uploads and production cost limits; appropriate consent/deletion process. |
| E1 | Unit tests for totals, eligibility, due calculations, state transitions and reconciliation; e2e real path in isolated env; lint/typecheck/build pass or blocker recorded. |
| U1 | At least one consenting real user uses deployed workflow; capture genuine feedback and baseline/comparison; label incomplete or simulated stages. |

## Required negative cases
Two accounts cross-owner IDs/storage paths; unauthenticated request; stale status/version; duplicate retries; zero/negative/invalid money or quantity; missing adjustment; duplicate and ambiguous invoice lines; different brands/installation scopes; sparse evidence; unreadable or malicious document; missing API key; expired URL; mobile small viewport; failed writeback transaction. No safety or security shortcuts.

## Release gates
Foundation: auth + RLS + minimal vehicle smoke, contracts, setup, actual checks, explicit stubs, handover. Pilot: deployable core slice, consent, safe processing and manual fallbacks. Submission: full tested P0 path (synthetic test separate from real use), no unresolved critical security, data integrity or fabricated claims. If real lifecycle incomplete or tests blocked, disclose honestly and show actual working subset. Lead owns go/no-go, not the coding agent.
