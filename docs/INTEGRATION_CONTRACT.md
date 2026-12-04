# Integration contract v1.0
Lead owns changes. Modules must use same types and endpoints; never introduce a competing table or status model. All IDs UUID, dates ISO 8601 (service_date YYYY-MM-DD), MYR sen integer, odometer km integer, JSON camelCase at API and snake_case in DB. API success `{ "data": ... }`; failure `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "requestId": "...", "fields": {} } }`. No raw SQL/provider errors. HTTP 400/401/403 or 404 for inaccessible resource/409/413/415/422/429/500/503 as appropriate. 501 explicit unimplemented during foundation. Server derives owner from session; reject unknown/extra fields at sensitive boundaries. Never send private data across owners.

## Shared DTOs (conceptual TypeScript)
```ts
type Id = string;
type MoneySen = number; // integer, nonnegative, safe bounded
type Item = { id: Id; label: string; categoryCode: string | null; quantity: number;
  unitSen: MoneySen | null; lineTotalSen: MoneySen; partBrand: string | null;
  partNumber: string | null; partGrade: string | null; labourScope: string | null;
  region: string | null; sourceLocator: string | null };
type Quote = { id: Id; sessionId: Id; version: number; state: 'draft'|'confirmed'|'superseded';
  lines: Item[]; adjustmentSen: number; totalSen: MoneySen; currency: 'MYR' };
type SessionStatus = 'draft'|'quoted'|'approved'|'in_progress'|'work_completed'|'reconciled'|'closed'|'cancelled';
type Assessment = 'below_observed_range'|'within_observed_range'|'above_observed_range'|'insufficient_evidence';
```
Quantity decimals are allowed; compare unit prices only for like units, maintain exact line totals in sen. `adjustmentSen` signed integer includes explicitly identified taxes/discounts. Confirmations reject inconsistent totals. AI output is separate from confirmed item DTOs. All writes use strict validated schemas.

## Routes (prefix /api/v1)
| Method & path | Owner | Input / output |
|---|---|---|
| GET/POST `/vehicles` | 3 (lead minimal) | list / create make, model, variant?, year → vehicle |
| GET/PATCH `/vehicles/{id}` | 3 | detail / permitted edits → vehicle |
| GET/POST `/vehicles/{id}/odometer` | 3 | history / km, observedAt, note? → reading |
| GET/POST `/vehicles/{id}/services` | 3 | list / confirmed manual record → service |
| GET `/vehicles/{id}/maintenance` | 3 | reminders with interval provenance and last service/reading |
| POST `/sessions` | 1 | vehicleId, title, workshopLabel? → session |
| GET `/sessions`, GET `/sessions/{id}` | 1 | list/detail with owned active and accepted IDs |
| POST `/sessions/{id}/transition` | 1 | targetStatus, expectedStatus → session or conflict |
| POST `/sessions/{id}/documents` | shared/1 | multipart file + kind, or controlled signed upload protocol → documentId |
| POST `/sessions/{id}/quotes` | 2 | manual draft or documentId extraction → draft quote version |
| PATCH `/quotes/{id}` | 2 | edit draft line items and adjustment → draft |
| POST `/quotes/{id}/confirm` | 2 | validate owner-reviewed draft → confirmed quote |
| POST `/quotes/{id}/analyse` | 2 | confirmed quote → grounded analysis |
| POST `/sessions/{id}/accept` | 1 | quoteId, selectedLineIds, adjustmentSen, expectedStatus, idempotencyKey → immutable snapshot |
| POST `/sessions/{id}/invoices` | 4 | manual draft or documentId extraction → draft invoice |
| PATCH `/invoices/{id}` | 4 | edit draft lines/adjustment → draft |
| POST `/invoices/{id}/confirm` | 4 | reviewed draft → confirmed invoice |
| POST `/sessions/{id}/reconcile` | 4 | invoiceId, snapshotId → reconciliation draft |
| POST `/reconciliations/{id}/confirm` | 4 | explicit reviewed mappings, acknowledgement → confirmed result |
| POST `/sessions/{id}/close` | 1+3+4 | reconciliationId, actual service entries linked to invoiceLineId, odometerKm?, serviceDate, idempotencyKey → session + records |

Foundation may expose explicit 501 for incomplete routes or omit them until implemented. Manual paths remain available when AI fails. Document IDs and references always checked for same owner, vehicle and session. GET `/sessions` and vehicle history must return only signed-in owner's data. Input limits enforced (e.g. 50 line items, 10 MB file pilot cap). Idempotent accept/close and duplicate document retries must not generate extra accepted versions/service records.

## State transitions and module handoffs
`draft → quoted` when first quote confirmed; `quoted → approved` when owner accepts; `approved → in_progress → work_completed → reconciled → closed`. `cancelled` from draft/quoted/approved with reason before work starts; after work starts record incomplete issue rather than erase history (lead-approved exception). Confirm additional quotes as new versions, preserve current accepted snapshot until owner accepts replacement; during approved/in_progress allow owner acceptance of an updated cumulative quote without regressing status. Quote confirmations during those states do not reset the session. Reconciliation requires work_completed + confirmed invoice + accepted snapshot. Confirm reconciliation sets reconciled; closing is separate and only after actual performed services confirmed. Do not auto-accept added work. All transitions verify current state and compare expected version; conflicts reload. Ownership and same-session checks on every step.

Verify reads Garage's vehicle/history through shared server service; Repair accepts Verify's confirmed quote; Protect uses Repair's immutable latest accepted snapshot and confirmed invoice; close calls Garage writeback via shared transaction/RPC. Both Verify and Protect use common extraction schema and upload service; no duplicate OCR pipelines. Member 1 owns acceptance/state transitions; member 4 owns reconciliation/audit integration, not acceptance mutations. Keep timestamps/IDs and approval provenance in UI. No workshop confirmation unless independently recorded in a future verified flow.

Concurrency: accept payload also includes expectedAcceptedSnapshotId (nullable for first acceptance); close verifies reviewed reconciliation refers to the current accepted snapshot and invoice. Same idempotency key and same request returns original result; mismatched request returns 409. On stale pointers, reload and re-review. Confirmation of a quote invokes Repair's state service transactionally rather than directly writing a second state machine. Versioned documents must not be silently replaced.

## Reconciliation arithmetic and review
Compute approved total from the immutable selected lines + accepted adjustment, and invoiced total from confirmed invoice lines + final adjustment. Net difference = invoiced total minus approved total (signed integer sen). Match one-to-one by stable identifier where available, otherwise unique normalised category/description + compatible brand/part number/unit/scope. A match with quantity or price change is `changed`; identical matching lines are `matched`. Unmatched approved lines are `removed`, unmatched invoiced lines are `added`; multiple plausible matches are `ambiguous` until explicitly reviewed. Never map one invoice line to multiple approved lines in P0. Preserve original IDs, amounts, matching reason and reviewed mapping. Display adjustments separately, and ensure signed deltas reconcile to the net difference after reviewed mappings. Reconciliation confirmation cannot proceed with unresolved ambiguity; user can explicitly designate unmatched items. No automatic assertion of actual work from invoice alone. Return `approvedTotalSen`, `invoiceTotalSen`, `deltaSen`, `approvedAdjustmentSen`, `invoiceAdjustmentSen`, `matches[]`, `warnings[]`; preserve versioned snapshot/invoice IDs. Member 4 implements deterministic matching and tests; member 1 owns state transition and close.
