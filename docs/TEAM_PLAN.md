# Team delivery plan
| Owner | Module | Secondary responsibility |
|---|---|---|
| Member 1 / lead | Foundation, Repair, integration/release | product direction and shared architecture |
| Member 2 | Verify, AI extraction adapter & pricing | collect and evaluate references/AI |
| Member 3 | Garage, maintenance & history | pilot interviews/usability |
| Member 4 | Protect, reconciliation | QA, evidence and demo |

Before foundation gate: everyone can validate requirements, recruit pilot, collect consented/anonymised reference data and define tests, subject to competition rules. Lead prepares foundation within first permitted day; share commit, env template, contract types and test setup. No one waits idle, no feature coding before allowed window. After handover branch from develop. Lead coordinates shared migration and contracts. Daily 15-minute sync: shipped, next, blocked, contract changes, user feedback. Merge small PRs daily. A second person reviews high-risk security or data changes.

| Day | Lead | Verify | Garage | Protect |
|---|---|---|---|---|
| 1 | Foundation, contract gate | Collect evidence, extraction cases | Interview owner, schedules | Gather sample quote/invoice pairs |
| 2 | Sessions & navigation | Extraction + manual input | Vehicle CRUD & odometer | Invoice entry/extraction |
| 3 | Accept snapshots, early deploy | Comparable evidence engine | History and basic reminders | Deterministic match |
| 4 | State transitions & integration | Personal history explanation | Sourced reminders, user test | Review ambiguous mappings |
| 5 | Close/writeback integration | AI evaluation, failure paths | Confirm records/idempotency | Reconcile confirmation, audit |
| 6 | Security & UI polish, freeze | Fix factual errors | Pilot and usability fixes | E2E, report evidence |
| 7 | Release and submission | Evaluation summary | Real impact summary | Demo + submission QA |

Target staging deployment by D3, pilot test usable slice D3–4, feature freeze D6 except release blockers. Use synthetic fixtures clearly identified; pilot evidence must be consented and actual. If dependencies slip, defer stretch goals, preserve manual end-to-end path. If no real invoice, show honest partial pilot and labelled synthetic completion. Lead handles deployment only with access and approval. Confirm challenge rules before starting.
