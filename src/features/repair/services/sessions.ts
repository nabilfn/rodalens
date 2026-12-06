import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { assertTransition, InvalidTransitionError, isPreWorkStatus } from "@/features/repair/services/state-machine";
import type { SessionDto, SessionStatus } from "@/lib/validation/contracts";
import type { ApprovalSnapshotRow, QuoteLineRow, RepairSessionRow } from "@/types/database";
import { z } from "zod";
import { createHash } from "node:crypto";

/**
 * Repair service: session lifecycle, owner acceptance with immutable
 * snapshots, and idempotent operations via operation_requests.
 * Acceptance criteria R1/R2.
 */

function toSessionDto(row: RepairSessionRow): SessionDto {
  return {
    id: row.id,
    vehicleId: row.vehicle_id,
    status: row.status,
    title: row.title,
    workshopLabel: row.workshop_label,
    activeQuoteId: row.active_quote_id,
    acceptedQuoteId: row.accepted_quote_id,
    acceptedSnapshotId: row.accepted_snapshot_id,
    closeReason: row.close_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getOwnedSessionRow(sessionId: string) {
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

export async function listSessions(): Promise<SessionDto[]> {
  await requireAuthenticatedUser(); // auth gate; RLS scopes rows to the owner
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("repair_sessions")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not load repair sessions.");
  return (data as RepairSessionRow[]).map(toSessionDto);
}

export async function getSession(sessionId: string): Promise<SessionDto> {
  const { session } = await getOwnedSessionRow(sessionId);
  return toSessionDto(session);
}

export const createSessionSchema = z
  .object({
    vehicleId: z.string().uuid(),
    title: z.string().trim().min(1).max(120),
    workshopLabel: z.string().trim().max(120).nullable().optional(),
  })
  .strict();
export type CreateSessionInput = z.infer<typeof createSessionSchema>;

export async function createSession(input: CreateSessionInput): Promise<SessionDto> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("id, owner_id")
    .eq("id", input.vehicleId)
    .maybeSingle();
  if (!vehicle || vehicle.owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Vehicle not found.");
  }

  const { data, error } = await supabase
    .from("repair_sessions")
    .insert({
      owner_id: user.id,
      vehicle_id: input.vehicleId,
      status: "draft",
      title: input.title,
      workshop_label: input.workshopLabel ?? null,
    })
    .select("*")
    .single();
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not create the repair session.");
  return toSessionDto(data as RepairSessionRow);
}

export const transitionSchema = z
  .object({
    targetStatus: z.enum([
      "draft", "quoted", "approved", "in_progress",
      "work_completed", "reconciled", "closed", "cancelled",
    ]),
    expectedStatus: z.enum([
      "draft", "quoted", "approved", "in_progress",
      "work_completed", "reconciled", "closed", "cancelled",
    ]),
    closeReason: z.string().trim().max(300).nullable().optional(),
  })
  .strict();

export async function transitionSession(
  sessionId: string,
  target: SessionStatus,
  expected: SessionStatus,
  closeReason?: string | null,
): Promise<SessionDto> {
  const { supabase, session } = await getOwnedSessionRow(sessionId);

  if (session.status !== expected) {
    throw new ApiError(
      "CONFLICT",
      `Session state changed: expected "${expected}" but the current state is "${session.status}". Reload and re-review.`,
      { currentStatus: session.status },
    );
  }
  if (target === "cancelled") {
    if (!isPreWorkStatus(session.status)) {
      throw new ApiError(
        "CONFLICT",
        "Work has already started. Record an issue instead of cancelling; history cannot be erased.",
      );
    }
    if (!closeReason || closeReason.trim().length === 0) {
      throw new ApiError("VALIDATION_ERROR", "Cancelling requires a reason.", { closeReason: "required" });
    }
  }
  try {
    assertTransition(session.status, target);
  } catch (error) {
    if (error instanceof InvalidTransitionError) {
      throw new ApiError("CONFLICT", error.message);
    }
    throw error;
  }

  const { data, error } = await supabase
    .from("repair_sessions")
    .update({
      status: target,
      ...(target === "cancelled" ? { close_reason: closeReason ?? null } : {}),
    })
    .eq("id", sessionId)
    .eq("status", expected)
    .select("*")
    .single();
  if (error) throw new ApiError("CONFLICT", "Transition failed due to a concurrent change. Reload and retry.");
  return toSessionDto(data as RepairSessionRow);
}

// ---------------------------------------------------------------------------
// Owner acceptance (immutable snapshot + idempotency)
// ---------------------------------------------------------------------------

export const acceptQuoteSchema = z
  .object({
    quoteId: z.string().uuid(),
    selectedLineIds: z.array(z.string().uuid()).min(1).max(50),
    adjustmentSen: z.number().int(),
    expectedStatus: z.enum(["quoted", "approved", "in_progress"]),
    idempotencyKey: z.string().trim().min(1).max(120),
    expectedAcceptedSnapshotId: z.string().uuid().nullable().default(null),
  })
  .strict();
export type AcceptQuoteInput = z.infer<typeof acceptQuoteSchema>;

function requestHash(input: AcceptQuoteInput): string {
  return createHash("sha256")
    .update(JSON.stringify({ ...input, idempotencyKey: undefined }))
    .digest("hex");
}

export async function acceptQuote(
  sessionId: string,
  input: AcceptQuoteInput,
): Promise<{ snapshotId: string; session: SessionDto }> {
  const { user, supabase, session } = await getOwnedSessionRow(sessionId);

  // Idempotency: identical retry returns the original result; a different
  // payload with the same key is a conflict (INTEGRATION_CONTRACT).
  const { data: existing } = await supabase
    .from("operation_requests")
    .select("id, request_hash, result_entity_id")
    .eq("session_id", sessionId)
    .eq("operation", "accept")
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();
  if (existing) {
    if (existing.request_hash !== requestHash(input)) {
      throw new ApiError("CONFLICT", "This idempotency key was already used with a different request.");
    }
    if (!existing.result_entity_id) {
      throw new ApiError("CONFLICT", "A previous request with this key is still being processed.");
    }
    const { data: snapshot } = await supabase
      .from("approval_snapshots")
      .select("*")
      .eq("id", existing.result_entity_id)
      .maybeSingle();
    if (snapshot) {
      const { data: currentSession } = await supabase
        .from("repair_sessions")
        .select("*")
        .eq("id", sessionId)
        .maybeSingle();
      return { snapshotId: snapshot.id as string, session: toSessionDto(currentSession as RepairSessionRow) };
    }
  }

  // Validate the quote: confirmed, same session, same owner.
  const { data: quote } = await supabase
    .from("quotes")
    .select("id, owner_id, session_id, state, version, adjustment_sen, total_sen")
    .eq("id", input.quoteId)
    .maybeSingle();
  if (!quote || quote.owner_id !== user.id || quote.session_id !== sessionId) {
    throw new ApiError("NOT_FOUND", "Quote not found for this session.");
  }
  if (quote.state !== "confirmed") {
    throw new ApiError("CONFLICT", "Only confirmed quotes can be accepted.");
  }

  // Selected lines must belong to that quote.
  const { data: lines } = await supabase
    .from("quote_lines")
    .select("*")
    .eq("quote_id", input.quoteId);
  const quoteLines = (lines as QuoteLineRow[]) ?? [];
  const selected = quoteLines.filter((l) => input.selectedLineIds.includes(l.id));
  if (selected.length !== input.selectedLineIds.length) {
    throw new ApiError("VALIDATION_ERROR", "One or more selected line items do not belong to this quote.");
  }

  // Optimistic state check.
  if (session.status !== input.expectedStatus) {
    throw new ApiError(
      "CONFLICT",
      `Session state changed: expected "${input.expectedStatus}" but the current state is "${session.status}". Reload and re-review.`,
      { currentStatus: session.status },
    );
  }
  if (session.accepted_snapshot_id !== input.expectedAcceptedSnapshotId) {
    throw new ApiError(
      "CONFLICT",
      "A different acceptance already exists. Reload and re-review before accepting a replacement.",
      { currentSnapshotId: session.accepted_snapshot_id ?? "none" },
    );
  }

  const acceptedTotalSen =
    selected.reduce((acc, l) => acc + l.line_total_sen, 0) + input.adjustmentSen;
  const snapshotLines = selected.map((l) => ({
    lineId: l.id,
    label: l.label,
    quantity: l.quantity,
    unitSen: l.unit_sen,
    lineTotalSen: l.line_total_sen,
    categoryCode: l.category_code,
    partBrand: l.part_brand,
    partNumber: l.part_number,
    partGrade: l.part_grade,
    labourScope: l.labour_scope,
    sourceLocator: l.source_locator,
  }));

  // Insert immutable snapshot (DB triggers block update/delete).
  const { data: snapshot, error: snapshotError } = await supabase
    .from("approval_snapshots")
    .insert({
      owner_id: user.id,
      session_id: sessionId,
      quote_id: input.quoteId,
      accepted_lines_json: snapshotLines,
      accepted_total_sen: acceptedTotalSen,
      adjustment_sen: input.adjustmentSen,
      recorded_by_owner: true,
      supersedes_snapshot_id: session.accepted_snapshot_id,
    })
    .select("id")
    .single();
  if (snapshotError) throw new ApiError("INTERNAL_ERROR", "Could not record acceptance.");

  // Update pointers + status (quoted → approved; during approved/in_progress
  // the acceptance is replaced without regressing status).
  const nextStatus: SessionStatus = session.status === "quoted" ? "approved" : session.status;
  const { data: updatedSession, error: sessionError } = await supabase
    .from("repair_sessions")
    .update({
      accepted_quote_id: input.quoteId,
      accepted_snapshot_id: snapshot.id,
      active_quote_id: input.quoteId,
      status: nextStatus,
    })
    .eq("id", sessionId)
    .select("*")
    .single();
  if (sessionError) throw new ApiError("INTERNAL_ERROR", "Could not update the session after acceptance.");

  // Record idempotency after success.
  const { error: opError } = await supabase.from("operation_requests").insert({
    owner_id: user.id,
    operation: "accept",
    session_id: sessionId,
    idempotency_key: input.idempotencyKey,
    request_hash: requestHash(input),
    result_entity_id: snapshot.id,
  });
  if (opError) {
    // Unique constraint hit by a concurrent identical request: report retry.
    throw new ApiError("CONFLICT", "A concurrent request with this idempotency key exists. Retry to fetch its result.");
  }

  return { snapshotId: snapshot.id as string, session: toSessionDto(updatedSession as RepairSessionRow) };
}

/** Latest immutable snapshot for a session (Protect consumes this). */
export async function getLatestSnapshot(sessionId: string): Promise<{
  id: string;
  quoteId: string;
  acceptedAt: string;
  acceptedTotalSen: number;
  adjustmentSen: number;
  lines: Array<Record<string, unknown>>;
} | null> {
  const { supabase } = await getOwnedSessionRow(sessionId);
  const { data } = await supabase
    .from("approval_snapshots")
    .select("*")
    .eq("session_id", sessionId)
    .order("accepted_at", { ascending: false })
    .limit(1);
  const row = (data as ApprovalSnapshotRow[] | null)?.[0];
  if (!row) return null;
  return {
    id: row.id,
    quoteId: row.quote_id,
    acceptedAt: row.accepted_at,
    acceptedTotalSen: row.accepted_total_sen,
    adjustmentSen: row.adjustment_sen,
    lines: row.accepted_lines_json as Array<Record<string, unknown>>,
  };
}
