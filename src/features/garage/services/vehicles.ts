import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import type { CreateVehicleInput, UpdateVehicleInput, VehicleDto } from "@/lib/validation/schemas";
import type { VehicleRow } from "@/types/database";

/**
 * Garage vehicle service (foundation smoke slice).
 * Owner identity always comes from the server session; RLS is defence in
 * depth. Rows map to the camelCase VehicleDto per INTEGRATION_CONTRACT.
 */

function toDto(row: VehicleRow): VehicleDto {
  return {
    id: row.id,
    ownerId: row.owner_id,
    make: row.make,
    model: row.model,
    variant: row.variant,
    year: row.year,
    plate: row.plate,
    archivedAt: row.archived_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listVehicles(): Promise<VehicleDto[]> {
  await requireAuthenticatedUser(); // auth gate; RLS scopes rows to the session owner
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("vehicles")
    .select("*")
    .is("archived_at", null)
    .order("created_at", { ascending: true });

  if (error) throw new ApiError("INTERNAL_ERROR", "Could not load vehicles.");
  return (data as VehicleRow[]).map(toDto);
}

export async function getVehicle(vehicleId: string): Promise<VehicleDto> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("vehicles")
    .select("*")
    .eq("id", vehicleId)
    .maybeSingle();

  if (error) throw new ApiError("INTERNAL_ERROR", "Could not load vehicle.");
  // Same id can only exist once per owner thanks to the composite unique key,
  // but an id belonging to another owner must look like a missing resource —
  // it must never be enumerable.
  if (!data || (data as VehicleRow).owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Vehicle not found.");
  }
  return toDto(data as VehicleRow);
}

export async function createVehicle(input: CreateVehicleInput): Promise<VehicleDto> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("vehicles")
    .insert({
      owner_id: user.id,
      make: input.make,
      model: input.model,
      variant: input.variant ?? null,
      year: input.year,
      plate: input.plate ?? null,
    })
    .select("*")
    .single();

  if (error) throw new ApiError("INTERNAL_ERROR", "Could not create vehicle.");
  return toDto(data as VehicleRow);
}

export async function updateVehicle(
  vehicleId: string,
  input: UpdateVehicleInput,
): Promise<VehicleDto> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  await getVehicle(vehicleId); // 404 for cross-owner, before any write

  const { data, error } = await supabase
    .from("vehicles")
    .update({
      ...(input.make !== undefined ? { make: input.make } : {}),
      ...(input.model !== undefined ? { model: input.model } : {}),
      ...(input.variant !== undefined ? { variant: input.variant } : {}),
      ...(input.year !== undefined ? { year: input.year } : {}),
      ...(input.plate !== undefined ? { plate: input.plate } : {}),
      ...(input.archivedAt !== undefined
        ? { archived_at: input.archivedAt ? input.archivedAt.toISOString() : null }
        : {}),
    })
    .eq("id", vehicleId)
    .eq("owner_id", user.id)
    .select("*")
    .single();

  if (error) throw new ApiError("INTERNAL_ERROR", "Could not update vehicle.");
  return toDto(data as VehicleRow);
}
