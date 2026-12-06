import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import type {
  MaintenanceReminderDto,
  MaintenanceRuleDto,
} from "@/lib/validation/schemas";
import type { MaintenanceRuleRow, OdometerReadingRow, ServiceRecordRow } from "@/types/database";

/**
 * Maintenance due logic (acceptance G2):
 * - When both interval types apply, whichever comes first triggers "due".
 * - No schedule or no history → "unknown"; never an inferred precise mileage.
 * - Rule provenance (source title/url) is always exposed to the user.
 */

const UPCOMING_WINDOW_DAYS = 30;
const UPCOMING_WINDOW_KM = 500;

function monthsBetween(fromIsoDate: string, now: Date): number {
  const from = new Date(fromIsoDate + "T00:00:00Z");
  let months = (now.getUTCFullYear() - from.getUTCFullYear()) * 12;
  months += now.getUTCMonth() - from.getUTCMonth();
  if (now.getUTCDate() < from.getUTCDate()) months -= 1;
  return Math.max(0, months);
}

function daysUntil(isoDate: string, now: Date): number {
  const target = new Date(isoDate + "T00:00:00Z").getTime();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return Math.round((target - today.getTime()) / 86_400_000);
}

function toRuleDto(row: MaintenanceRuleRow): MaintenanceRuleDto {
  return {
    id: row.id,
    make: row.make,
    model: row.model,
    categoryCode: row.category_code,
    intervalKm: row.interval_km,
    intervalMonths: row.interval_months,
    sourceTitle: row.source_title,
    sourceUrl: row.source_url,
    sourceDate: row.source_date,
    verificationStatus: row.verification_status,
    notes: row.notes,
  };
}

export async function listMaintenanceRules(
  make: string,
  model: string,
): Promise<MaintenanceRuleDto[]> {
  await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("maintenance_rules")
    .select("*")
    .eq("make", make)
    .eq("model", model)
    .eq("verification_status", "verified");
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not load maintenance rules.");
  return (data as MaintenanceRuleRow[]).map(toRuleDto);
}

export async function getMaintenanceReminders(
  vehicleId: string,
): Promise<MaintenanceReminderDto[]> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const { data: vehicle, error: vehicleError } = await supabase
    .from("vehicles")
    .select("id, owner_id, make, model")
    .eq("id", vehicleId)
    .maybeSingle();
  if (vehicleError) throw new ApiError("INTERNAL_ERROR", "Could not load vehicle.");
  if (!vehicle || vehicle.owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Vehicle not found.");
  }

  const [rulesResult, readingsResult, servicesResult] = await Promise.all([
    supabase
      .from("maintenance_rules")
      .select("*")
      .eq("make", vehicle.make)
      .eq("model", vehicle.model)
      .eq("verification_status", "verified"),
    supabase
      .from("odometer_readings")
      .select("*")
      .eq("vehicle_id", vehicleId)
      .order("observed_at", { ascending: false })
      .limit(1),
    supabase
      .from("service_records")
      .select("*")
      .eq("vehicle_id", vehicleId)
      .order("service_date", { ascending: false }),
  ]);
  if (rulesResult.error || readingsResult.error || servicesResult.error) {
    throw new ApiError("INTERNAL_ERROR", "Could not compute maintenance reminders.");
  }

  const rules = rulesResult.data as MaintenanceRuleRow[];
  const latestReading = (readingsResult.data as OdometerReadingRow[])[0] ?? null;
  const services = servicesResult.data as ServiceRecordRow[];
  const now = new Date();

  return rules.map((rule) => {
    const lastForCategory = services.find((s) => s.category_code === rule.category_code) ?? null;
    const reminder: MaintenanceReminderDto = {
      categoryCode: rule.category_code,
      status: "unknown",
      basis: "none",
      lastServiceDate: lastForCategory?.service_date ?? null,
      lastServiceOdometerKm: lastForCategory?.odometer_km ?? null,
      latestReadingKm: latestReading?.km ?? null,
      latestReadingDate: latestReading?.observed_at ?? null,
      distanceSinceKm: null,
      monthsSince: null,
      intervalKm: rule.interval_km,
      intervalMonths: rule.interval_months,
      estimatedDueKm: null,
      estimatedDueDate: null,
      ruleId: rule.id,
      sourceTitle: rule.source_title,
      sourceUrl: rule.source_url,
      note: rule.notes,
    };

    if (lastForCategory) {
      const months = monthsBetween(lastForCategory.service_date, now);
      reminder.monthsSince = months;
      if (latestReading && lastForCategory.odometer_km !== null) {
        // Confirmed reading minus recorded service odometer: both are actual
        // values, so this distance is measured, not inferred.
        reminder.distanceSinceKm = Math.max(0, latestReading.km - lastForCategory.odometer_km);
      }
    }

    const distanceDue =
      lastForCategory && rule.interval_km !== null && reminder.distanceSinceKm !== null
        ? reminder.distanceSinceKm >= rule.interval_km
        : null;
    const timeDue =
      lastForCategory && rule.interval_months !== null
        ? monthsBetween(lastForCategory.service_date, now) >= rule.interval_months
        : null;
    const distanceUpcoming =
      lastForCategory && rule.interval_km !== null && reminder.distanceSinceKm !== null
        ? rule.interval_km - reminder.distanceSinceKm <= UPCOMING_WINDOW_KM
        : null;
    const timeUpcoming =
      lastForCategory && rule.interval_months !== null
        ? daysUntil(addMonths(lastForCategory.service_date, rule.interval_months), now) <=
          UPCOMING_WINDOW_DAYS
        : null;

    if (distanceDue === null && timeDue === null) {
      reminder.status = "unknown";
      reminder.basis = "none";
      return reminder;
    }

    const due = distanceDue === true || timeDue === true;
    const upcoming = distanceUpcoming === true || timeUpcoming === true;
    reminder.status = due ? "due" : upcoming ? "upcoming" : "ok";
    if (distanceDue === true && timeDue === true) reminder.basis = "both";
    else if (distanceDue === true) reminder.basis = "distance";
    else if (timeDue === true) reminder.basis = "time";
    else if (distanceUpcoming === true && timeUpcoming === true) reminder.basis = "both";
    else if (distanceUpcoming === true) reminder.basis = "distance";
    else if (timeUpcoming === true) reminder.basis = "time";

    // Estimated due points are clearly derived from rule intervals; the UI
    // must label them as estimates, never as confirmed mileage.
    if (lastForCategory) {
      if (rule.interval_km !== null && lastForCategory.odometer_km !== null) {
        reminder.estimatedDueKm = lastForCategory.odometer_km + rule.interval_km;
      }
      if (rule.interval_months !== null) {
        reminder.estimatedDueDate = addMonths(lastForCategory.service_date, rule.interval_months);
      }
    }
    return reminder;
  });
}

function addMonths(isoDate: string, months: number): string {
  const d = new Date(isoDate + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}
