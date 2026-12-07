/**
 * Hand-written database row types used by feature services (branded Uuid,
 * narrower than the generated types). The authoritative generated types from
 * the LIVE staging database live in `src/types/database.generated.ts`
 * (regenerate: `npx supabase gen types typescript --remote --schema public`).
 * Reconciliation status: verified against live schema 2026-12-07 — all 17
 * public tables match migration 0001–0004.
 */

export type Uuid = string & { __uuid: never };
export type TimestampTz = string; // ISO 8601 UTC

export interface VehicleRow {
  id: Uuid;
  owner_id: Uuid;
  make: string;
  model: string;
  variant: string | null;
  year: number;
  plate: string | null;
  archived_at: TimestampTz | null;
  created_at: TimestampTz;
  updated_at: TimestampTz;
}

export interface OdometerReadingRow {
  id: Uuid;
  owner_id: Uuid;
  vehicle_id: Uuid;
  km: number;
  observed_at: string; // YYYY-MM-DD
  source: "manual" | "service";
  note: string | null;
  created_at: TimestampTz;
}

export interface ServiceRecordRow {
  id: Uuid;
  owner_id: Uuid;
  vehicle_id: Uuid;
  service_date: string; // YYYY-MM-DD
  odometer_km: number | null;
  category_code: string;
  description: string;
  part_brand: string | null;
  part_number: string | null;
  cost_sen: number | null;
  provenance: "self_reported" | "document_supported";
  source_invoice_line_id: Uuid | null;
  document_id: Uuid | null;
  created_at: TimestampTz;
  updated_at: TimestampTz;
}

export interface RepairSessionRow {
  id: Uuid;
  owner_id: Uuid;
  vehicle_id: Uuid;
  status:
    | "draft"
    | "quoted"
    | "approved"
    | "in_progress"
    | "work_completed"
    | "reconciled"
    | "closed"
    | "cancelled";
  title: string;
  workshop_label: string | null;
  active_quote_id: Uuid | null;
  accepted_quote_id: Uuid | null;
  accepted_snapshot_id: Uuid | null;
  close_reason: string | null;
  created_at: TimestampTz;
  updated_at: TimestampTz;
}

export interface DocumentRow {
  id: Uuid;
  owner_id: Uuid;
  vehicle_id: Uuid;
  session_id: Uuid | null;
  kind: "quote" | "invoice" | "service_receipt";
  storage_key: string;
  mime_type: string;
  byte_size: number;
  processing_status: "uploaded" | "processing" | "extracted" | "failed";
  consent_at: TimestampTz | null;
  created_at: TimestampTz;
}

export interface QuoteRow {
  id: Uuid;
  owner_id: Uuid;
  session_id: Uuid;
  document_id: Uuid | null;
  version: number;
  state: "draft" | "confirmed" | "superseded";
  total_sen: number;
  adjustment_sen: number;
  currency: "MYR";
  source: "manual" | "extracted";
  created_at: TimestampTz;
  updated_at: TimestampTz;
}

export interface QuoteLineRow {
  id: Uuid;
  owner_id: Uuid;
  quote_id: Uuid;
  label: string;
  category_code: string | null;
  quantity: number;
  unit_sen: number | null;
  line_total_sen: number;
  part_brand: string | null;
  part_number: string | null;
  part_grade: string | null;
  labour_scope: string | null;
  region: string | null;
  confidence: number | null;
  source_locator: string | null;
  created_at: TimestampTz;
}

export interface PriceReferenceRow {
  id: Uuid;
  category_code: string;
  make: string;
  model: string | null;
  variant: string | null;
  year_from: number | null;
  year_to: number | null;
  part_brand: string | null;
  part_number: string | null;
  part_grade: string | null;
  scope: "parts_only" | "installed" | "labour_only";
  region: string;
  observed_on: string;
  amount_sen: number;
  quantity: number;
  source_group: string;
  source_title: string;
  source_url: string | null;
  evidence_note: string;
  status: "pending" | "eligible" | "rejected";
  duplicate_key: string;
  reviewer_id: Uuid | null;
  created_at: TimestampTz;
  updated_at: TimestampTz;
}

export interface MaintenanceRuleRow {
  id: Uuid;
  make: string;
  model: string;
  variant: string | null;
  year_from: number | null;
  year_to: number | null;
  category_code: string;
  interval_km: number | null;
  interval_months: number | null;
  source_title: string;
  source_url: string | null;
  source_date: string | null;
  verification_status: "unverified" | "verified" | "rejected";
  notes: string | null;
  created_at: TimestampTz;
  updated_at: TimestampTz;
}

export interface QuoteAnalysisRow {
  id: Uuid;
  owner_id: Uuid;
  quote_id: Uuid;
  input_hash: string;
  generated_at: TimestampTz;
  result_json: unknown;
  provider: string | null;
  model: string | null;
  policy_version: string;
  created_at: TimestampTz;
}

export interface ApprovalSnapshotRow {
  id: Uuid;
  owner_id: Uuid;
  session_id: Uuid;
  quote_id: Uuid;
  accepted_at: TimestampTz;
  accepted_lines_json: unknown; // immutable line copies; never mutated
  accepted_total_sen: number;
  adjustment_sen: number;
  recorded_by_owner: boolean;
  supersedes_snapshot_id: Uuid | null;
  created_at: TimestampTz;
}

export interface InvoiceRow {
  id: Uuid;
  owner_id: Uuid;
  session_id: Uuid;
  document_id: Uuid | null;
  version: number;
  state: "draft" | "confirmed" | "superseded";
  total_sen: number;
  adjustment_sen: number;
  currency: "MYR";
  created_at: TimestampTz;
  updated_at: TimestampTz;
}

export interface InvoiceLineRow {
  id: Uuid;
  owner_id: Uuid;
  invoice_id: Uuid;
  label: string;
  category_code: string | null;
  quantity: number;
  unit_sen: number | null;
  line_total_sen: number;
  part_brand: string | null;
  part_number: string | null;
  part_grade: string | null;
  labour_scope: string | null;
  region: string | null;
  confidence: number | null;
  source_locator: string | null;
  created_at: TimestampTz;
}

export interface ReconciliationRow {
  id: Uuid;
  owner_id: Uuid;
  session_id: Uuid;
  invoice_id: Uuid;
  snapshot_id: Uuid;
  input_hash: string;
  result_json: unknown;
  reviewed_at: TimestampTz | null;
  reviewed_mappings_json: unknown | null;
  created_at: TimestampTz;
}

export interface AuditEventRow {
  id: Uuid;
  owner_id: Uuid | null;
  session_id: Uuid | null;
  action: string;
  entity_type: string;
  entity_id: Uuid | null;
  details_json: Record<string, unknown>;
  occurred_at: TimestampTz;
}

export interface OperationRequestRow {
  id: Uuid;
  owner_id: Uuid;
  operation: "accept" | "close";
  session_id: Uuid;
  idempotency_key: string;
  request_hash: string;
  result_entity_id: Uuid | null;
  created_at: TimestampTz;
}
