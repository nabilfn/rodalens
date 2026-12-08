import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import type { CreateOdometerInput, OdometerDto } from "@/lib/validation/schemas";
import type { OdometerReadingRow } from "@/types/database";

async function latestMatching(vehicleId: string, km: number, observedAt: string): Promise<OdometerReadingRow | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("odometer_readings")
    .select("*")
    .eq("vehicle_id", vehicleId)
    .eq("km", km)
    .eq("observed_at", observedAt)
    .maybeSingle();
  return (data as OdometerReadingRow) ?? null;
}

function toDto(row: OdometerReadingRow): OdometerDto {
  return {
    id: row.id,
    vehicleId: row.vehicle_id,
    km: row.km,
    observedAt: row.observed_at,
    source: row.source,
    note: row.note,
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

export async function listOdometer(vehicleId: string): Promise<OdometerDto[]> {
  const { supabase } = await getOwnedVehicleRow(vehicleId);
  const { data, error } = await supabase
    .from("odometer_readings")
    .select("*")
    .eq("vehicle_id", vehicleId)
    .order("observed_at", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not load odometer history.");
  return (data as OdometerReadingRow[]).map(toDto);
}

/**
 * Latest confirmed chronological reading, not max(km): a correction recorded
 * later must not hide that the newest trusted value is lower.
 */
export async function latestReading(vehicleId: string): Promise<OdometerDto | null> {
  const readings = await listOdometer(vehicleId);
  // listOdometer is newest-first by observed_at; first row wins.
  return readings[0] ?? null;
}

export async function addOdometerReading(
  vehicleId: string,
  input: CreateOdometerInput,
): Promise<OdometerDto> {
  const { user, supabase } = await getOwnedVehicleRow(vehicleId);

  // Future-dated readings would create misleading confirmed history. Allow a
  // small timezone grace (Asia/Kuala_Lumpur is UTC+8) of one day.
  const todayKl = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  if (input.observedAt > todayKl) {
    throw new ApiError(
      "VALIDATION_ERROR",
      `The reading date ${input.observedAt} is in the future. Enter the date the odometer was actually observed.`,
      { observedAt: "future_date" },
    );
  }

  if (!input.isCorrection) {
    const previous = await latestReading(vehicleId);
    if (previous && input.km < previous.km) {
      // DATABASE_SCHEMA: reject backwards readings unless explicit correction.
      throw new ApiError(
        "CONFLICT",
        `Reading of ${input.km} km is earlier than the latest recorded value of ${previous.km} km. Record it as a correction with a note if this is intentional.`,
        { km: "backwards_reading" },
      );
    }
  } else if (!input.note || input.note.trim().length === 0) {
    throw new ApiError("VALIDATION_ERROR", "A correction requires a note explaining it.", {
      note: "required_for_correction",
    });
  }

  // Duplicate hygiene: an identical reading (same day + same km) is almost
  // always a double-submit; return the existing row rather than storing noise.
  const { data: existing } = await supabase
    .from("odometer_readings")
    .select("id, vehicle_id, km, observed_at, source, note, created_at")
    .eq("vehicle_id", vehicleId)
    .eq("km", input.km)
    .eq("observed_at", input.observedAt)
    .maybeSingle();
  if (existing) {
    const e = existing as unknown as OdometerReadingRow;
    return {
      id: e.id,
      vehicleId: e.vehicle_id,
      km: e.km,
      observedAt: e.observed_at,
      source: e.source,
      note: e.note,
      createdAt: e.created_at,
    };
  }

  // Upsert on the (vehicle_id, km, observed_at) unique index (migration 0007):
  // concurrent identical submits all resolve to the single stored row instead
  // of racing inserts. ignoreDuplicates=false because the serial check above
  // already routed corrections/existing rows.
  const { data, error } = await supabase
    .from("odometer_readings")
    .upsert(
      {
        owner_id: user.id,
        vehicle_id: vehicleId,
        km: input.km,
        observed_at: input.observedAt,
        source: input.source,
        note: input.note ?? null,
      },
      { onConflict: "vehicle_id,km,observed_at", ignoreDuplicates: true },
    )
    .select("*")
    .maybeSingle();
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not save the reading.");
  if (!data) {
    // Lost the upsert race: fetch the winning row.
    const existing = await latestMatching(vehicleId, input.km, input.observedAt);
    if (existing) return toDto(existing);
    throw new ApiError("INTERNAL_ERROR", "Could not save the reading.");
  }
  return toDto(data as OdometerReadingRow);
}
