import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { reconcile, type RecLine, type ReconciliationResult } from "@/features/protect/services/reconciliation-engine";
import { getLatestSnapshot } from "@/features/repair/services/sessions";
import { transitionSession } from "@/features/repair/services/sessions";
import { insertDocumentedServiceRecord } from "@/features/garage/services/service-records";
import { z } from "zod";
import { createHash } from "node:crypto";
import type { InvoiceRow, InvoiceLineRow, ReconciliationRow, RepairSessionRow } from "@/types/database";

/**
 * Protect service: invoice drafts, confirmation, reconciliation against the
 * latest accepted snapshot, and the close/writeback transaction (P2).
 * Close is idempotent via operation_requests; retried requests return the
 * existing result without duplicating service records (unique
 * source_invoice_line_id constraint as defence in depth).
 */

async function getOwnedSession(sessionId: string) {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("repair_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();
  if (!data || data.owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Repair session not found.");
  }
  return { user, supabase, session: data as RepairSessionRow };
}

const invoiceLineSchema = z.object({
  label: z.string().trim().min(1).max(200),
  categoryCode: z.string().max(50).nullable().default(null),
  quantity: z.number().positive().max(1000),
  unitSen: z.number().int().nonnegative().nullable().default(null),
  lineTotalSen: z.number().int().nonnegative(),
  partBrand: z.string().max(100).nullable().default(null),
  partNumber: z.string().max(100).nullable().default(null),
  labourScope: z.string().max(50).nullable().default(null),
  sourceLocator: z.string().max(300).nullable().default(null),
});

export const createInvoiceDraftSchema = z
  .object({
    sessionId: z.string().uuid(),
    documentId: z.string().uuid().nullable().default(null),
    adjustmentSen: z.number().int().default(0),
    lines: z.array(invoiceLineSchema).min(1).max(50),
  })
  .strict();
export type CreateInvoiceDraftInput = z.infer<typeof createInvoiceDraftSchema>;

function invoiceHash(lines: unknown, adjustmentSen: number): string {
  return createHash("sha256").update(JSON.stringify({ lines, adjustmentSen })).digest("hex");
}

export async function createInvoiceDraft(input: CreateInvoiceDraftInput): Promise<{ id: string; version: number }> {
  const { user, supabase, session } = await getOwnedSession(input.sessionId);
  if (session.status === "draft" || session.status === "quoted") {
    throw new ApiError("CONFLICT", "An invoice can only be created after work has started.");
  }

  const { data: versions } = await supabase
    .from("invoices")
    .select("version")
    .eq("session_id", input.sessionId);
  const nextVersion = ((versions as Array<{ version: number }> | null) ?? []).reduce(
    (max, v) => Math.max(max, v.version), 0) + 1;

  const totalSen = input.lines.reduce((acc, l) => acc + l.lineTotalSen, 0) + input.adjustmentSen;

  const { data: invoice, error } = await supabase
    .from("invoices")
    .insert({
      owner_id: user.id,
      session_id: input.sessionId,
      document_id: input.documentId,
      version: nextVersion,
      state: "draft",
      total_sen: totalSen,
      adjustment_sen: input.adjustmentSen,
      currency: "MYR",
    })
    .select("id, version")
    .single();
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not create the invoice draft.");

  const { error: linesError } = await supabase.from("invoice_lines").insert(
    input.lines.map((l) => ({
      owner_id: user.id,
      invoice_id: invoice.id,
      label: l.label,
      category_code: l.categoryCode,
      quantity: l.quantity,
      unit_sen: l.unitSen,
      line_total_sen: l.lineTotalSen,
      part_brand: l.partBrand,
      part_number: l.partNumber,
      labour_scope: l.labourScope,
      source_locator: l.sourceLocator,
    })),
  );
  if (linesError) throw new ApiError("INTERNAL_ERROR", "Could not save invoice line items.");
  return { id: invoice.id as string, version: invoice.version as number };
}

export async function confirmInvoice(invoiceId: string): Promise<{ id: string; state: string }> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const { data: invoice } = await supabase
    .from("invoices")
    .select("id, owner_id, state")
    .eq("id", invoiceId)
    .maybeSingle();
  if (!invoice || invoice.owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Invoice not found.");
  }
  if (invoice.state !== "draft") {
    throw new ApiError("CONFLICT", "Only draft invoices can be confirmed.");
  }
  const { error } = await supabase
    .from("invoices")
    .update({ state: "confirmed" })
    .eq("id", invoiceId)
    .eq("state", "draft");
  if (error) throw new ApiError("CONFLICT", "Invoice was already changed. Reload and retry.");
  return { id: invoiceId, state: "confirmed" };
}

function toRecLine(row: InvoiceLineRow | Record<string, unknown>): RecLine {
  const r = row as Record<string, unknown>;
  return {
    lineId: r.id as string,
    label: r.label as string,
    quantity: Number(r.quantity),
    unitSen: (r.unit_sen as number | null) ?? (r.unitSen as number | null) ?? null,
    lineTotalSen: (r.line_total_sen as number) ?? (r.lineTotalSen as number),
    categoryCode: (r.category_code as string | null) ?? (r.categoryCode as string | null) ?? null,
    partBrand: (r.part_brand as string | null) ?? (r.partBrand as string | null) ?? null,
    partNumber: (r.part_number as string | null) ?? (r.partNumber as string | null) ?? null,
    labourScope: (r.labour_scope as string | null) ?? (r.labourScope as string | null) ?? null,
  };
}

export async function reconcileInvoice(
  sessionId: string,
  invoiceId: string,
): Promise<ReconciliationResult & { reconciliationId: string }> {
  const { user, supabase, session } = await getOwnedSession(sessionId);
  if (session.status !== "work_completed") {
    throw new ApiError("CONFLICT", `Reconciliation requires the session to be work_completed (current: "${session.status}").`);
  }

  const { data: invoice } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", invoiceId)
    .maybeSingle();
  if (!invoice || (invoice as InvoiceRow).owner_id !== user.id || (invoice as InvoiceRow).session_id !== sessionId) {
    throw new ApiError("NOT_FOUND", "Invoice not found for this session.");
  }
  if ((invoice as InvoiceRow).state !== "confirmed") {
    throw new ApiError("CONFLICT", "Only confirmed invoices can be reconciled.");
  }

  const snapshot = await getLatestSnapshot(sessionId);
  if (!snapshot) {
    throw new ApiError("CONFLICT", "No accepted snapshot exists for this session. Accept a quote first.");
  }

  const { data: invoiceLines } = await supabase
    .from("invoice_lines")
    .select("*")
    .eq("invoice_id", invoiceId);
  const invLines = ((invoiceLines as InvoiceLineRow[]) ?? []).map(toRecLine);
  const snapLines = snapshot.lines.map(toRecLine);

  const result = reconcile(
    snapLines,
    invLines,
    snapshot.acceptedTotalSen,
    (invoice as InvoiceRow).total_sen,
    snapshot.adjustmentSen,
    (invoice as InvoiceRow).adjustment_sen,
  );

  // Persist as a draft reconciliation for review (not yet confirmed).
  const { data: recRow, error } = await supabase
    .from("reconciliations")
    .insert({
      owner_id: user.id,
      session_id: sessionId,
      invoice_id: invoiceId,
      snapshot_id: snapshot.id,
      input_hash: invoiceHash(invLines, (invoice as InvoiceRow).adjustment_sen),
      result_json: result,
    })
    .select("id")
    .single();
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not save the reconciliation draft.");
  return { ...result, reconciliationId: recRow.id as string };
}

export const confirmReconciliationSchema = z
  .object({
    reconciliationId: z.string().uuid(),
    /** Explicit reviewed mapping decisions: ambiguous kinds resolved by user. */
    resolvedAmbiguities: z.array(z.object({
      snapshotLineId: z.string().uuid().nullable(),
      invoiceLineId: z.string().uuid().nullable(),
      decision: z.enum(["matched", "added", "removed"]),
    })).max(50).default([]),
  })
  .strict();

export async function confirmReconciliation(
  sessionId: string,
  input: z.infer<typeof confirmReconciliationSchema>,
): Promise<{ reconciliationId: string; status: string }> {
  const { user, supabase, session } = await getOwnedSession(sessionId);
  if (session.status !== "work_completed") {
    throw new ApiError("CONFLICT", "Reconciliation confirmation requires work_completed.");
  }

  const { data: rec } = await supabase
    .from("reconciliations")
    .select("*")
    .eq("id", input.reconciliationId)
    .maybeSingle();
  if (!rec || (rec as ReconciliationRow).owner_id !== user.id || (rec as ReconciliationRow).session_id !== sessionId) {
    throw new ApiError("NOT_FOUND", "Reconciliation not found.");
  }
  if ((rec as ReconciliationRow).reviewed_at) {
    throw new ApiError("CONFLICT", "This reconciliation was already confirmed.");
  }

  const result = (rec as ReconciliationRow).result_json as ReconciliationResult;
  const unresolved = result.matches.filter((m) => m.kind === "ambiguous");
  const resolvedIds = new Set(input.resolvedAmbiguities.map((a) => `${a.snapshotLineId ?? "-"}:${a.invoiceLineId ?? "-"}`));
  const stillUnresolved = unresolved.filter(
    (m) => !resolvedIds.has(`${m.snapshotLineId ?? "-"}:${m.invoiceLineId ?? "-"}`),
  );
  if (stillUnresolved.length > 0) {
    throw new ApiError(
      "UNPROCESSABLE",
      "Reconciliation cannot be confirmed with unresolved ambiguous items. Review each one explicitly.",
      { ambiguous: String(stillUnresolved.length) },
    );
  }

  const { error } = await supabase
    .from("reconciliations")
    .update({ reviewed_at: new Date().toISOString(), reviewed_mappings_json: input.resolvedAmbiguities })
    .eq("id", input.reconciliationId);
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not record the reconciliation review.");

  // Advance state through Repair's service (member-1 boundary preserved).
  const updated = await transitionSession(sessionId, "reconciled", "work_completed");
  return { reconciliationId: input.reconciliationId, status: updated.status };
}

export const closeSessionSchema = z
  .object({
    reconciliationId: z.string().uuid(),
    serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
    odometerKm: z.number().int().min(0).max(2_000_000).nullable().default(null),
    /** Owner-confirmed actual performed services (from reviewed reconciliation). */
    actualLines: z.array(z.object({
      invoiceLineId: z.string().uuid(),
      categoryCode: z.string().max(50),
      description: z.string().trim().min(1).max(500),
    })).min(1).max(50),
    idempotencyKey: z.string().trim().min(1).max(120),
  })
  .strict();
export type CloseSessionInput = z.infer<typeof closeSessionSchema>;

export async function closeSession(
  sessionId: string,
  input: CloseSessionInput,
): Promise<{ status: string; alreadyClosed: boolean }> {
  const { user, supabase, session } = await getOwnedSession(sessionId);

  // Idempotency FIRST: a concurrent identical close must return the original
  // result — including when the winner already flipped the session to closed
  // (otherwise the loser would fail the reconciled-status check and report a
  // misleading "reload and retry" that can never succeed).
  const { data: existing } = await supabase
    .from("operation_requests")
    .select("id, request_hash, result_entity_id")
    .eq("session_id", sessionId)
    .eq("operation", "close")
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();
  if (existing) {
    if (existing.request_hash !== invoiceHash(input.actualLines, 0)) {
      throw new ApiError("CONFLICT", "This idempotency key was already used with a different close request.");
    }
    return { status: session.status, alreadyClosed: true };
  }

  // A concurrently-completed close (session already closed, same reviewed
  // reconciliation, same payload) is an idempotent success even when the
  // operation_requests row has not landed yet.
  if (session.status === "closed") {
    const { data: rec } = await supabase
      .from("reconciliations")
      .select("id, snapshot_id, owner_id, invoice_id")
      .eq("id", input.reconciliationId)
      .maybeSingle();
    if (
      rec &&
      (rec as { owner_id?: string }).owner_id === user.id &&
      session.accepted_snapshot_id &&
      (rec as { snapshot_id?: string }).snapshot_id === session.accepted_snapshot_id
    ) {
      return { status: "closed", alreadyClosed: true };
    }
    throw new ApiError("CONFLICT", "This session is already closed.");
  }

  if (session.status !== "reconciled") {
    throw new ApiError("CONFLICT", `Closing requires a reconciled session (current: "${session.status}").`);
  }

  // Validate reconciliation refers to the current accepted snapshot.
  const { data: rec } = await supabase
    .from("reconciliations")
    .select("id, snapshot_id, reviewed_at, owner_id, invoice_id")
    .eq("id", input.reconciliationId)
    .maybeSingle();
  if (!rec || (rec as ReconciliationRow).owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Reconciliation not found.");
  }
  if (!(rec as ReconciliationRow).reviewed_at) {
    throw new ApiError("CONFLICT", "The reconciliation must be reviewed before closing.");
  }
  if (session.accepted_snapshot_id && (rec as ReconciliationRow).snapshot_id !== session.accepted_snapshot_id) {
    throw new ApiError("CONFLICT", "The reviewed reconciliation refers to an older accepted snapshot. Re-review the latest one.");
  }

  // Writeback: one service record per owner-confirmed invoice line, idempotent
  // via unique source_invoice_line_id; repeated close inserts nothing new.
  const { data: invoiceLines } = await supabase
    .from("invoice_lines")
    .select("*")
    .eq("invoice_id", (rec as ReconciliationRow).invoice_id);
  const invLines = new Set<string>(((invoiceLines as InvoiceLineRow[]) ?? []).map((l) => l.id as string));

  let documentId: string | null = null;
  const { data: invoiceRow } = await supabase
    .from("invoices")
    .select("document_id")
    .eq("id", (rec as ReconciliationRow).invoice_id)
    .maybeSingle();
  documentId = ((invoiceRow as { document_id: string | null } | null)?.document_id) ?? null;

  for (const actual of input.actualLines) {
    if (!invLines.has(actual.invoiceLineId)) {
      throw new ApiError("VALIDATION_ERROR", "A confirmed service does not match an invoice line of this session.");
    }
    const vehicleId: string = session.vehicle_id;
    await insertDocumentedServiceRecord(vehicleId, {
      serviceDate: input.serviceDate,
      odometerKm: input.odometerKm,
      categoryCode: actual.categoryCode,
      description: actual.description,
      partBrand: null,
      partNumber: null,
      costSen: null,
      sourceInvoiceLineId: actual.invoiceLineId,
      documentId,
    });
  }

  // Optional odometer reading for the completed service (deduped upstream).
  if (input.odometerKm !== null) {
    const { data: readingExists } = await supabase
      .from("odometer_readings")
      .select("id")
      .eq("vehicle_id", session.vehicle_id)
      .eq("km", input.odometerKm)
      .maybeSingle();
    if (!readingExists) {
      await supabase.from("odometer_readings").insert({
        owner_id: user.id,
        vehicle_id: session.vehicle_id,
        km: input.odometerKm,
        observed_at: input.serviceDate,
        source: "service",
        note: null,
      });
    }
  }

  // Close via Repair's state service. Under a concurrent duplicate close the
  // loser may observe a stale "reconciled" row and fail the transition here —
  // that race is an idempotent success, not an error to reload.
  let closed;
  try {
    closed = await transitionSession(sessionId, "closed", "reconciled");
  } catch (error) {
    if (error instanceof ApiError && error.code === "CONFLICT") {
      // Another identical close won the race. Verify final state and succeed
      // idempotently (writeback is duplicate-protected upstream).
      const { data: finalSession } = await supabase
        .from("repair_sessions")
        .select("id, status, accepted_snapshot_id")
        .eq("id", sessionId)
        .maybeSingle();
      const { data: recCheck } = await supabase
        .from("reconciliations")
        .select("id, snapshot_id, owner_id")
        .eq("id", input.reconciliationId)
        .maybeSingle();
      if (
        (finalSession as { status?: string } | null)?.status === "closed" &&
        (recCheck as { owner_id?: string } | null)?.owner_id === user.id &&
        (finalSession as { accepted_snapshot_id?: string } | null)?.accepted_snapshot_id ===
          (recCheck as { snapshot_id?: string } | null)?.snapshot_id
      ) {
        return { status: "closed", alreadyClosed: true };
      }
    }
    throw error;
  }

  const { error: opError } = await supabase.from("operation_requests").insert({
    owner_id: user.id,
    operation: "close",
    session_id: sessionId,
    idempotency_key: input.idempotencyKey,
    request_hash: invoiceHash(input.actualLines, 0),
    result_entity_id: null,
  });
  if (opError) {
    // Concurrent duplicate close: state is already closed; treat as success.
    return { status: closed.status, alreadyClosed: true };
  }
  return { status: closed.status, alreadyClosed: false };
}

/** Route-level helper: confirm by reconciliation id (session derived from it). */
export async function confirmReconciliationByReconciliationId(
  reconciliationId: string,
  input: z.infer<typeof confirmReconciliationSchema>,
): Promise<{ reconciliationId: string; status: string }> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const { data: rec } = await supabase
    .from("reconciliations")
    .select("session_id, owner_id")
    .eq("id", reconciliationId)
    .maybeSingle();
  if (!rec || (rec as ReconciliationRow).owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Reconciliation not found.");
  }
  return confirmReconciliation((rec as ReconciliationRow).session_id as string, input);
}
