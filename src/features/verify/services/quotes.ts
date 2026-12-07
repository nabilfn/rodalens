import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { transitionSession } from "@/features/repair/services/sessions";
import { getAiAdapter, type ExtractionResult, type DocumentKind } from "@/lib/ai/adapter";
import { sniffUpload, validateUpload, MAX_LINES_PER_DOCUMENT, MAX_MONEY_SEN } from "@/lib/validation/schemas";
import { z } from "zod";

/**
 * Verify quote service: draft → confirm lifecycle with exact sen arithmetic.
 * Confirmation rejects inconsistent totals (sum(lines) + adjustment ≠ total).
 * Extraction happens only on explicit user action and only when a provider
 * is configured; unconfigured AI is reported honestly, never faked.
 */

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

export async function uploadDocument(
  vehicleId: string,
  file: File,
  kind: DocumentKind,
  consentGiven: boolean,
): Promise<{ documentId: string; processingStatus: string }> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const guard = validateUpload({ size: file.size, type: file.type });
  if (!guard.ok) throw new ApiError("UNSUPPORTED_MEDIA_TYPE", guard.reason);
  const sniff = await sniffUpload(file);
  if (!sniff.ok) throw new ApiError("UNSUPPORTED_MEDIA_TYPE", sniff.reason);
  if (!consentGiven) {
    throw new ApiError(
      "VALIDATION_ERROR",
      "Explicit consent is required before a document is stored and processed.",
      { consent: "required" },
    );
  }

  // Verify ownership of the vehicle before writing anything.
  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("id, owner_id")
    .eq("id", vehicleId)
    .maybeSingle();
  if (!vehicle || vehicle.owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Vehicle not found.");
  }

  const bytes = await file.arrayBuffer();
  // Random server-issued key scoped to owner; content never indexed publicly.
  const objectKey = `owner/${user.id}/${globalThis.crypto.randomUUID()}-${kind}`;
  const { error: storageError } = await supabase.storage
    .from("documents")
    .upload(objectKey, bytes, { contentType: file.type });
  if (storageError) throw new ApiError("INTERNAL_ERROR", "Could not store the document.");

  const { data, error } = await supabase
    .from("documents")
    .insert({
      owner_id: user.id,
      vehicle_id: vehicleId,
      kind,
      storage_key: objectKey,
      mime_type: file.type,
      byte_size: file.size,
      processing_status: "uploaded",
      consent_at: new Date().toISOString(),
    })
    .select("id, processing_status")
    .single();
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not record the document.");
  return { documentId: data.id, processingStatus: data.processing_status };
}

// ---------------------------------------------------------------------------
// Quote drafts (manual or extracted)
// ---------------------------------------------------------------------------

const draftLineSchema = z.object({
  label: z.string().trim().min(1).max(200),
  categoryCode: z.string().max(50).nullable().default(null),
  quantity: z.number().positive().max(1000),
  unitSen: z.number().int().nonnegative().max(MAX_MONEY_SEN).nullable().default(null),
  lineTotalSen: z.number().int().nonnegative().max(MAX_MONEY_SEN),
  partBrand: z.string().max(100).nullable().default(null),
  partNumber: z.string().max(100).nullable().default(null),
  partGrade: z.string().max(50).nullable().default(null),
  labourScope: z.string().max(50).nullable().default(null),
  region: z.string().max(50).nullable().default(null),
  sourceLocator: z.string().max(300).nullable().default(null),
});

export const createQuoteDraftSchema = z
  .object({
    vehicleId: z.string().uuid(),
    documentId: z.string().uuid().nullable().default(null),
    source: z.enum(["manual", "extracted"]),
    adjustmentSen: z.number().int().default(0),
    lines: z.array(draftLineSchema).min(1).max(MAX_LINES_PER_DOCUMENT),
    // Optional extraction payload when source=extracted; validated separately.
  })
  .strict();
export type CreateQuoteDraftInput = z.infer<typeof createQuoteDraftSchema>;

export function validateTotals(
  lines: Array<{ lineTotalSen: number }>,
  adjustmentSen: number,
  totalSen: number,
): void {
  const sumLines = lines.reduce((acc, l) => acc + l.lineTotalSen, 0);
  const expected = sumLines + adjustmentSen;
  if (expected !== totalSen) {
    throw new ApiError(
      "UNPROCESSABLE",
      "Totals do not reconcile: sum of line items plus adjustment must equal the quote total. Correct the amounts before confirming.",
      { totalSen: `expected ${expected}, received ${totalSen}` },
    );
  }
}

export async function createQuoteDraft(input: CreateQuoteDraftInput): Promise<{ id: string; version: number }> {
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

  // Find or create a draft session for this vehicle (draft state only).
  let session: { id: string } | null = null;
  const { data: existingSession } = await supabase
    .from("repair_sessions")
    .select("id, owner_id, status")
    .eq("vehicle_id", input.vehicleId)
    .maybeSingle();
  if (existingSession && existingSession.owner_id === user.id && existingSession.status === "draft") {
    session = { id: existingSession.id };
  } else {
    const { data: created, error } = await supabase
      .from("repair_sessions")
      .insert({
        owner_id: user.id,
        vehicle_id: input.vehicleId,
        status: "draft",
        title: `Repair — ${new Date().toISOString().slice(0, 10)}`,
      })
      .select("id")
      .single();
    if (error) throw new ApiError("INTERNAL_ERROR", "Could not create a repair session.");
    session = created;
  }

  // Next version for this session.
  const { data: versions } = await supabase
    .from("quotes")
    .select("version")
    .eq("session_id", session.id);
  const nextVersion = ((versions as Array<{ version: number }> | null) ?? []).reduce(
    (max, v) => Math.max(max, v.version),
    0,
  ) + 1;

  const totalSen = input.lines.reduce((acc, l) => acc + l.lineTotalSen, 0) + input.adjustmentSen;

  const { data: quote, error: quoteError } = await supabase
    .from("quotes")
    .insert({
      owner_id: user.id,
      session_id: session.id,
      document_id: input.documentId,
      version: nextVersion,
      state: "draft",
      total_sen: totalSen,
      adjustment_sen: input.adjustmentSen,
      currency: "MYR",
      source: input.source,
    })
    .select("id, version")
    .single();
  if (quoteError) throw new ApiError("INTERNAL_ERROR", "Could not create the quote draft.");

  const { error: linesError } = await supabase.from("quote_lines").insert(
    input.lines.map((l) => ({
      owner_id: user.id,
      quote_id: quote.id,
      label: l.label,
      category_code: l.categoryCode,
      quantity: l.quantity,
      unit_sen: l.unitSen,
      line_total_sen: l.lineTotalSen,
      part_brand: l.partBrand,
      part_number: l.partNumber,
      part_grade: l.partGrade,
      labour_scope: l.labourScope,
      region: l.region,
      source_locator: l.sourceLocator,
    })),
  );
  if (linesError) throw new ApiError("INTERNAL_ERROR", "Could not save quote line items.");

  return { id: quote.id, version: quote.version };
}

export async function confirmQuote(quoteId: string): Promise<{ id: string; state: string; sessionId: string; version: number }> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const { data: quote } = await supabase
    .from("quotes")
    .select("id, owner_id, session_id, state, total_sen, adjustment_sen, version")
    .eq("id", quoteId)
    .maybeSingle();
  if (!quote || quote.owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Quote not found.");
  }
  if (quote.state !== "draft") {
    throw new ApiError("CONFLICT", "Only draft quotes can be confirmed.");
  }

  const { data: lines } = await supabase
    .from("quote_lines")
    .select("line_total_sen")
    .eq("quote_id", quoteId);
  validateTotals(
    ((lines as Array<{ line_total_sen: number }>) ?? []).map((l) => ({ lineTotalSen: l.line_total_sen })),
    quote.adjustment_sen as number,
    quote.total_sen as number,
  );

  const { error } = await supabase
    .from("quotes")
    .update({ state: "confirmed" })
    .eq("id", quoteId)
    .eq("state", "draft");
  if (error) throw new ApiError("CONFLICT", "Quote was already changed. Reload and retry.");

  // Session transition draft → quoted on first confirmed quote (INTEGRATION
  // CONTRACT: "draft → quoted when first quote confirmed"). Repair owns the
  // transition rules; call its state service through the shared transition
  // function with optimistic expected status.
  const { data: session } = await supabase
    .from("repair_sessions")
    .select("id, owner_id, status")
    .eq("id", quote.session_id)
    .maybeSingle();
  if (session && session.owner_id === user.id && session.status === "draft") {
    await transitionSession(quote.session_id as string, "quoted", "draft");
  }

  return {
    id: quote.id as string,
    state: "confirmed",
    sessionId: quote.session_id as string,
    version: quote.version as number,
  };
}

/**
 * Extraction on explicit action. Returns the validated draft payload derived
 * from the AI result; when no provider is configured the error is surfaced to
 * the user so manual entry can be used. The draft is created immediately so
 * the user can edit before confirming.
 */
export async function extractQuoteFromDocument(
  vehicleId: string,
  documentId: string,
): Promise<ExtractionResult> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const { data: doc } = await supabase
    .from("documents")
    .select("id, owner_id, vehicle_id, storage_key, mime_type, processing_status, kind")
    .eq("id", documentId)
    .maybeSingle();
  if (!doc || doc.owner_id !== user.id || doc.vehicle_id !== vehicleId) {
    throw new ApiError("NOT_FOUND", "Document not found.");
  }
  if (doc.processing_status !== "uploaded") {
    throw new ApiError("CONFLICT", "Document has already been processed.");
  }

  const { data: stored } = await supabase.storage.from("documents").download(doc.storage_key as string);
  if (!stored) throw new ApiError("INTERNAL_ERROR", "Stored document could not be read.");

  await supabase.from("documents").update({ processing_status: "processing" }).eq("id", documentId);
  try {
    const adapter = getAiAdapter();
    const result = await adapter.extractDocument({
      documentKind: doc.kind as DocumentKind,
      content: await stored.arrayBuffer(),
      mimeType: doc.mime_type as string,
    });
    await supabase.from("documents").update({ processing_status: "extracted" }).eq("id", documentId);
    // Validate totals before returning; discrepancy is a warning, not silent accept.
    if (result.totalSen !== null) {
      try {
        validateTotals(
          result.items.map((i) => ({ lineTotalSen: i.lineTotalSen ?? 0 })),
          result.adjustmentSen,
          result.totalSen,
        );
      } catch {
        result.warnings.push("Extracted total does not match the sum of line items; please review and correct.");
      }
    }
    return result;
  } catch (error) {
    await supabase.from("documents").update({ processing_status: "failed" }).eq("id", documentId);
    throw error; // AiUnavailableError etc. mapped by envelope
  }
}

export async function listQuoteLines(quoteId: string): Promise<Array<{ id: string; label: string; quantity: number; unitSen: number | null; lineTotalSen: number; categoryCode: string | null }>> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const { data: quote } = await supabase
    .from("quotes")
    .select("id, owner_id")
    .eq("id", quoteId)
    .maybeSingle();
  if (!quote || quote.owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Quote not found.");
  }
  const { data, error } = await supabase
    .from("quote_lines")
    .select("id, label, quantity, unit_sen, line_total_sen, category_code")
    .eq("quote_id", quoteId);
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not load quote lines.");
  return ((data as Array<Record<string, unknown>>) ?? []).map((l) => ({
    id: l.id as string,
    label: l.label as string,
    quantity: Number(l.quantity),
    unitSen: (l.unit_sen as number | null) ?? null,
    lineTotalSen: l.line_total_sen as number,
    categoryCode: (l.category_code as string | null) ?? null,
  }));
}
