# Curated evidence manifest — Honda City 1.5 (GN2 sedan), Malaysia

## Vehicle identification (source: paultan.org/research/honda/city/gn2gn3-facelift)
- Model: Honda City 1.5 (sedan), generation GN2/GN3 facelift, 2023–2026YM, Malaysia (CKD).
- Powertrain: 1,498 cc NA petrol, CVT (petrol variants). e:HEV variants excluded (different fluid/service items).

## Maintenance schedule source
- **Source:** Honda Malaysia official maintenance schedule, "CITY 1.5 2023YM-2026YM"
- **URL:** https://www.honda.com.my/doc/maintenance/2496
- **Accessed:** 2026-12-07 · Prices as of 8 Oct 2026 (published, incl. labour + service tax, after 15% member discount)
- **Interval basis:** kilometres or months, whichever comes first.

| Item | Interval (per official schedule) | Published price (RM, installed) |
|---|---|---|
| Engine oil + drain plug washer | 10,000 km / 6 months | 178.63 per service |
| Oil filter | 20,000 km / 12 months | 47.70 |
| Air cleaner element | replace 30,000 km / 18 months | 98.29 |
| Dust & pollen (cabin) filter | replace 30,000 km / 18 months | 104.75 |
| CVT transmission fluid | replace 40,000 km / 24 months | 208.90 |
| Brake fluid | replace 60,000 km / 36 months | 43.78 |
| Iridium spark plugs | replace 100,000 km / 60 months | 387.67 |
| Coolant | inspect at services; replace 200,000 km / 120 months | 81.36 |

## Brake pads — deliberately NO interval
The official schedule lists only **brake inspection** (every 10,000 km, RM10.17) — pad replacement is condition-based. RodaLens therefore records **no replacement interval** for brake pads (unknown state), exactly per the policy: never invent schedules.

## Import decision (docs/templates/CURATED_DATA_IMPORT.md rules applied)
- `maintenance_rules`: 8 verified rows (above), make=Honda, model=City, variant=1.5, year 2023–2026, verification_status=verified, source URLs recorded.
- `price_references`: the Honda published service-package prices are **asking/published installed prices from the manufacturer** — recorded as eligible with scope=installed, source_group=honda-malaysia-official, region=national, with the caveat in evidence_note that these are published service-package prices (15% member discount applied), not independent workshop quotations.
- Independence warning: all rows share ONE source group. The evidence engine requires ≥3 independent groups before showing a range — with only this source, Verify will honestly show **insufficient_evidence** and list the Honda reference individually. That is the designed behaviour; collecting independent workshop quotes is the next evidence task (owner/pilot consent required).
