# Design system — proposed v1
RodaLens / rodalens. / Your car. Your clarity. Premium automotive technology, practical and trustworthy. Wordmark text until custom logo approved. No implied workshop certification.

| Token | Value | Usage |
|---|---|---|
| Obsidian | #111820 | Dark shell, text on light backgrounds |
| Volt Lime | #C4F82A | Select brand accents and dark-surface primary action with dark text |
| Off White | #F5F5F0 | Light surface |
| Titanium | #737F8C | Secondary accents; validate contrast before text use |
| Ink | #17212B | Main text |
| Line | #D9DFE3 | Subtle dividers |
| Success | #16634D | Label + icon for completed |
| Warning | #8A5300 | Label + icon for attention |
| Danger | #A12C33 | Label + icon for error |

Geist or Plus Jakarta Sans (choose one, use accessible fallbacks); compact labels, tabular numerals for money/mileage, readable 16px body, consistent 4/8px spacing, moderate 6–10px radii, restrained shadows. Light-first high readability in workshop daylight; optional dark mode only if fully supported. No lime text on white without contrast verification. Use semantic headings, 44px touch targets where feasible, keyboard focus, accessible names, text alternatives, contrast checks and reduced motion. Colour is not sole status cue. Avoid glassmorphism, generic gradients, giant dashboard cards and chatbot-first layout.

## Navigation and screens
Mobile: Garage / Verify / Repair / account; Protect nested in session. Desktop sidebar mirrors routes. Landing explains consumer benefit and sign-in. Garage shows vehicle, latest actual reading/date, due/unknown maintenance and history. Verify guided upload/manual input → review extracted table → explanation with reference details. Repair status timeline with accepted version, item decisions and changes. Protect comparison side-by-side or stacked mobile, explicit unmatched/ambiguous items and net delta. Primary action visible on small screens, never hidden by bottom nav. Keep empty/loading/error states, manual fallback, confirmation and retry. Labels BM/English, use Malaysian formatting RM and km; don't translate part names incorrectly. Source explanations and timestamps nearby. Avoid fabricated figures and hardcoded sample data in production routes. Shared components only lead-reviewed changes.
