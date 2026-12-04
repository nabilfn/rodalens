# RodaLens | Master PRD v1.0
**Status:** proposed team baseline. **Team:** TakTidur.exe. **Tagline:** Your car. Your clarity.

## Product definition
RodaLens helps vehicle owners understand, verify and record automotive service decisions at any workshop. Its core advantage hypothesis is combining personal service history, comparable local prices, manufacturer schedules and an accountable quotation-to-invoice workflow. Do not claim Malaysia's first or untested uniqueness. Primary pilot: one real vehicle owner known to the team; a mechanic is an optional collaborator, not a prerequisite. Confirm actual pain and consent before building. Secondary user: family helper (stretch). Workshops are future customers.

## P0: competition MVP
| ID | Module | Required outcome |
|---|---|---|
| F1 | Foundation | Owner can securely sign in and access responsive private app |
| G1 | Garage | Create/edit vehicle (make, model, variant, year), manual odometer log and service records |
| G2 | Garage | Service reminders using confirmed mileage and explicitly sourced time/distance intervals |
| V1 | Verify | Upload quotation image/PDF or manually enter it; confirm extracted line items |
| V2 | Verify | Compare eligible items to curated, comparable local evidence; disclose sources and uncertainty |
| V3 | Verify | Explain quotation in plain BM/English with relevant service history/schedules and questions to ask |
| R1 | Repair | Create repair session, select vehicle, attach quote, record accepted item subset and immutable version |
| R2 | Repair | Track status and additional requests by version; distinguish owner-recorded approval from workshop confirmation |
| P1 | Protect | Upload or manually enter final invoice; confirm extracted items and compare to accepted snapshot |
| P2 | Protect/Repair | Review matched/changed/added/removed/ambiguous charges; confirm actual completed service entries once |

## Out of scope until P0 works
P1 stretch: AI odometer scanning, family review link, item-level photos, PartLife, expense forecast, voice intake. P2 future: workshop SaaS, public community price contributions, marketplace, fleet, supplier integration, automated vehicle diagnostics, native app, payments. Not part of core acceptance. No public workshop scoring, automatic safety decisions, real-time GPS or OBD integration.

## User flow
Sign in → add vehicle and actual odometer → optionally record prior services → start repair session → upload quotation (or manual entry) → confirm extraction → analyse → choose accepted items → record owner acceptance → track additional versions → record work completed → upload invoice → confirm extracted lines and mappings → review differences → confirm actual service performed and mileage → update Garage. Users may start with Verify and create/select a repair session first. The system must handle missing history, no pricing matches, unclear line items and offline/retry failure gracefully. No workshop account required.

## Success measures (targets, not results)
At least one consenting owner uses a deployed product for a genuine task during the permitted build window; ideally a second owner and mechanic interview. Record baseline time and errors/confusion for manual quote review; compare with RodaLens on the same or comparable task, recording caveats. Collect comprehension questions answered, discrepancy detection, completion rate, corrections, perceived usefulness and consented testimonial. Aim for one full real repair lifecycle; if no actual invoice arrives, honestly show only real stages completed and a labelled synthetic reconciliation test. No inflated claims or forced adoption.

## Scope fallback
If comparable prices unavailable, ship transparent extraction + evidence-insufficient analysis + questions, not invented figures. If AI unavailable, manual input preserves flow. If time limited, reduce status states/UI polish extras and defer stretch features; keep ownership, snapshots, confirmed writeback and safe data handling. Check actual challenge judging criteria and build-window rules before proceeding.
