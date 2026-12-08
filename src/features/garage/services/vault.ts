import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { validateUpload, sniffUpload } from "@/lib/validation/schemas";

/**
 * F05 private document vault. Unifies quote/invoice/receipt/service docs in
 * one owner-scoped view over the existing `documents` table + private
 * storage. Signed URLs are short-lived and ownership-checked. No AI runs on
 * upload — extraction always requires separate explicit consent.
 */

export interface VaultItem {
  id: string;
  kind: string;
  filename: string; // sanitised display name from storage key
  vehicleId: string;
  vehicleLabel: string | null;
  sessionId: string | null;
  mimeType: string;
  byteSize: number;
  processingStatus: string;
  createdAt: string;
}

export interface VaultList {
  items: VaultItem[];
  vehicles: Array<{ id: string; label: string }>;
}

function sanitiseFilename(storageKey: string): string {
  // storage key format: owner/<uuid>/<uuid>-<kind> — display a clean label
  const base = storageKey.split("/").pop() ?? "document";
  const safe = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 60);
  return safe;
}

export async function listVault(filters: { vehicleId?: string; kind?: string }): Promise<VaultList> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const { data: ownVehicles } = await supabase
    .from("vehicles")
    .select("id, make, model")
    .order("created_at", { ascending: true });
  const vehicles = ((ownVehicles ?? []) as Array<{ id: string; make: string; model: string }>).map((v) => ({
    id: v.id,
    label: `${v.make} ${v.model}`,
  }));
  const ownIds = new Set(vehicles.map((v) => v.id));

  let query = supabase
    .from("documents")
    .select("id, kind, vehicle_id, session_id, storage_key, mime_type, byte_size, processing_status, created_at")
    .order("created_at", { ascending: false });
  if (filters.vehicleId) query = query.eq("vehicle_id", filters.vehicleId);
  if (filters.kind) query = query.eq("kind", filters.kind);

  const { data: docs, error } = await query;
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not load documents.");

  const items: VaultItem[] = ((docs ?? []) as Array<Record<string, unknown>>)
    .filter((d) => ownIds.has(d.vehicle_id as string)) // cross-owner defence in depth
    .map((d) => ({
      id: d.id as string,
      kind: d.kind as string,
      filename: sanitiseFilename(d.storage_key as string),
      vehicleId: d.vehicle_id as string,
      vehicleLabel: vehicles.find((v) => v.id === d.vehicle_id)?.label ?? null,
      sessionId: (d.session_id as string | null) ?? null,
      mimeType: d.mime_type as string,
      byteSize: d.byte_size as number,
      processingStatus: d.processing_status as string,
      createdAt: d.created_at as string,
    }));

  return { items, vehicles };
}

export async function createSignedDownload(documentId: string): Promise<string> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const { data: doc } = await supabase
    .from("documents")
    .select("id, owner_id, storage_key")
    .eq("id", documentId)
    .maybeSingle();
  if (!doc || doc.owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Document not found.");
  }
  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUrl(doc.storage_key as string, 300); // 5 minutes
  if (error || !data) throw new ApiError("INTERNAL_ERROR", "Could not create a download link.");
  return data.signedUrl;
}

/** Upload a general vault document (receipt/service doc) without AI processing. */
export async function uploadVaultDocument(
  vehicleId: string,
  file: File,
  kind: "quote" | "invoice" | "service_receipt",
): Promise<{ documentId: string }> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const guard = validateUpload({ size: file.size, type: file.type });
  if (!guard.ok) throw new ApiError("UNSUPPORTED_MEDIA_TYPE", guard.reason);
  const sniff = await sniffUpload(file);
  if (!sniff.ok) throw new ApiError("UNSUPPORTED_MEDIA_TYPE", sniff.reason);

  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("id, owner_id")
    .eq("id", vehicleId)
    .maybeSingle();
  if (!vehicle || vehicle.owner_id !== user.id) throw new ApiError("NOT_FOUND", "Vehicle not found.");

  const bytes = await file.arrayBuffer();
  const objectKey = `owner/${user.id}/${globalThis.crypto.randomUUID()}-${kind}`;
  const { error: storageError } = await supabase.storage.from("documents").upload(objectKey, bytes, {
    contentType: file.type,
  });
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
      consent_at: null, // no AI without separate consent
    })
    .select("id")
    .single();
  if (error) {
    // Prevent orphan storage objects on metadata failure: best-effort cleanup.
    await supabase.storage.from("documents").remove([objectKey]).catch(() => undefined);
    throw new ApiError("INTERNAL_ERROR", "Could not record the document.");
  }
  return { documentId: data.id as string };
}

/**
 * Delete an unlinked document. Linked immutable records are never cascade-
 * deleted; for documents referenced by quotes/invoices, deletion of the file
 * is offered only after explaining the consequence — this endpoint deletes
 * the object and marks the row, keeping financial history intact.
 */
export async function deleteVaultDocument(documentId: string): Promise<{ deleted: boolean; linked: boolean }> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const { data: doc } = await supabase
    .from("documents")
    .select("id, owner_id, storage_key")
    .eq("id", documentId)
    .maybeSingle();
  if (!doc || doc.owner_id !== user.id) throw new ApiError("NOT_FOUND", "Document not found.");

  // Linked financial records check (quote/invoice document_id references).
  const { data: linkedQuote } = await supabase.from("quotes").select("id").eq("document_id", documentId).limit(1);
  const { data: linkedInvoice } = await supabase.from("invoices").select("id").eq("document_id", documentId).limit(1);
  const linked = !!((linkedQuote && linkedQuote.length > 0) || (linkedInvoice && linkedInvoice.length > 0));

  if (linked) {
    // Keep the metadata row (financial history references it) but remove the private object.
    const { error: removeError } = await supabase.storage.from("documents").remove([doc.storage_key as string]);
    if (removeError) throw new ApiError("INTERNAL_ERROR", "Could not remove the file.");
    await supabase.from("documents").update({ processing_status: "failed" }).eq("id", documentId);
    return { deleted: true, linked: true };
  }

  const { error: removeError } = await supabase.storage.from("documents").remove([doc.storage_key as string]);
  if (removeError) throw new ApiError("INTERNAL_ERROR", "Could not remove the file.");
  const { error: deleteError } = await supabase.from("documents").delete().eq("id", documentId);
  if (deleteError) throw new ApiError("INTERNAL_ERROR", "Could not delete the document record.");
  return { deleted: true, linked: false };
}
