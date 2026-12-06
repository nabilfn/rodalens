import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import type { CreateServiceRecordInput, ServiceRecordDto } from "@/lib/validation/schemas";
import type { ServiceRecordRow } from "@/types/database";

function toDto(row: ServiceRecordRow): ServiceRecordDto {
  return {
    id: row.id,
    vehicleId: row.vehicle_id,
    serviceDate: row.service_date,
    odometerKm: row.odometer_km,
    categoryCode: row.category_code,
    description: row.description,
    partBrand: row.part_brand,
    partNumber: row.part_number,
    costSen: row.cost_sen,
    provenance: row.provenance,
    createdAt: row.created_at,
  };
}

async function getOwnedVehicleRow(vehicleId: string) {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("vehicles")
    .select("id, owner_id")
    .eq("id", vehicleId)
    .maybeSingle();
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not check vehicle.");
  if (!data || data.owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Vehicle not found.");
  }
  return { user, supabase };
}

export async function listServiceRecords(vehicleId: string): Promise<ServiceRecordDto[]> {
  const { supabase } = await getOwnedVehicleRow(vehicleId);
  const { data, error } = await supabase
    .from("service_records")
    .select("*")
    .eq("vehicle_id", vehicleId)
    .order("service_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not load service history.");
  return (data as ServiceRecordRow[]).map(toDto);
}

export async function addServiceRecord(
  vehicleId: string,
  input: CreateServiceRecordInput,
): Promise<ServiceRecordDto> {
  const { user, supabase } = await getOwnedVehicleRow(vehicleId);

  const { data, error } = await supabase
    .from("service_records")
    .insert({
      owner_id: user.id,
      vehicle_id: vehicleId,
      service_date: input.serviceDate,
      odometer_km: input.odometerKm ?? null,
      category_code: input.categoryCode,
      description: input.description,
      part_brand: input.partBrand ?? null,
      part_number: input.partNumber ?? null,
      cost_sen: input.costSen ?? null,
      provenance: "self_reported",
    })
    .select("*")
    .single();
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not save the service record.");
  return toDto(data as ServiceRecordRow);
}

/**
 * Transactional writeback helper used by the Repair close flow (Phase 4).
 * Idempotent: the DB unique constraint on source_invoice_line_id prevents a
 * duplicate service record; the caller supplies provenance document links.
 */
export async function insertDocumentedServiceRecord(
  vehicleId: string,
  row: {
    serviceDate: string;
    odometerKm: number | null;
    categoryCode: string;
    description: string;
    partBrand: string | null;
    partNumber: string | null;
    costSen: number | null;
    sourceInvoiceLineId: string;
    documentId: string | null;
  },
): Promise<ServiceRecordDto | null> {
  const { user, supabase } = await getOwnedVehicleRow(vehicleId);
  const { data, error } = await supabase
    .from("service_records")
    .upsert(
      {
        owner_id: user.id,
        vehicle_id: vehicleId,
        service_date: row.serviceDate,
        odometer_km: row.odometerKm,
        category_code: row.categoryCode,
        description: row.description,
        part_brand: row.partBrand,
        part_number: row.partNumber,
        cost_sen: row.costSen,
        provenance: "document_supported",
        source_invoice_line_id: row.sourceInvoiceLineId,
        document_id: row.documentId,
      },
      { onConflict: "source_invoice_line_id", ignoreDuplicates: true },
    )
    .select("*")
    .maybeSingle();
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not record the completed service.");
  return data ? toDto(data as ServiceRecordRow) : null;
}
