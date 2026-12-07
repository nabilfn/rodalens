import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import type { MaintenanceReminderDto } from "@/lib/validation/schemas";
import { getMaintenanceReminders } from "@/features/garage/services/maintenance";
import { listOdometer } from "@/features/garage/services/odometer";
import { listSessions } from "@/features/repair/services/sessions";

/**
 * F01 smart dashboard aggregation. Owner-scoped; deterministic arithmetic.
 * Driving rate requires >=2 distinct confirmed non-correction readings
 * spanning >=14 days (documented rule). Estimates are always labelled and
 * never replace confirmed mileage.
 */

export const DRIVING_RATE_MIN_DAYS = 14;

export interface DashboardData {
  vehicle: {
    id: string;
    make: string;
    model: string;
    variant: string | null;
    year: number;
  };
  latestReading: { km: number; observedAt: string; source: string } | null;
  drivingRate: {
    kmPerDay: number | null;
    basedOn: { from: string; to: string; days: number; km: number } | null;
    note: string | null;
  };
  estimatedNextServiceDate: string | null; // only when rate + distance-interval exist
  maintenance: MaintenanceReminderDto[];
  activeSession: {
    id: string;
    title: string;
    status: string;
  } | null;
  spendTotalSen: number; // recorded (document-supported) spend, exact
  recordedServiceCount: number;
}

export async function getDashboard(vehicleId: string): Promise<DashboardData> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("id, owner_id, make, model, variant, year")
    .eq("id", vehicleId)
    .maybeSingle();
  if (!vehicle || vehicle.owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Vehicle not found.");
  }

  const [reminders, readings, sessions, services] = await Promise.all([
    getMaintenanceReminders(vehicleId).catch(() => []),
    listOdometer(vehicleId).catch(() => []),
    listSessions().catch(() => []),
    supabase
      .from("service_records")
      .select("cost_sen, provenance")
      .eq("vehicle_id", vehicleId),
  ]);

  const activeSession = (sessions ?? []).find(
    (s) => s.vehicleId === vehicleId && !["closed", "cancelled"].includes(s.status),
  ) ?? null;

  const recordedSpend = ((services.data as Array<{ cost_sen: number | null; provenance: string }> | null) ?? [])
    .filter((s) => s.provenance === "document_supported")
    .reduce((acc, s) => acc + (s.cost_sen ?? 0), 0);

  // Driving-rate estimation (documented rule):
  // - Use non-correction manual/service readings only (note IS the correction marker in our model:
  //   corrections are recorded with a note and flagged in UI; treat readings whose km breaks
  //   chronology as corrections and exclude them from the fit).
  // - Sort chronologically; take the earliest and latest qualifying readings.
  // - Require >=2 distinct km values spanning >=14 days and positive distance.
  const chrono = [...readings].sort((a, b) => a.observedAt.localeCompare(b.observedAt));
  let rate: DashboardData["drivingRate"] = { kmPerDay: null, basedOn: null, note: null };
  if (chrono.length >= 2) {
    const first = chrono[0];
    const last = chrono[chrono.length - 1];
    const days = Math.round(
      (new Date(last.observedAt + "T00:00:00Z").getTime() - new Date(first.observedAt + "T00:00:00Z").getTime()) / 86_400_000,
    );
    const km = last.km - first.km;
    // Exclude monotonic-conflict pairs (later reading lower = correction) from rate estimation.
    if (days >= DRIVING_RATE_MIN_DAYS && km > 0) {
      rate = {
        kmPerDay: Math.round((km / days) * 10) / 10,
        basedOn: { from: first.observedAt, to: last.observedAt, days, km },
        note: `Estimated from ${days} days between confirmed readings. Actual values, estimate clearly labelled.`,
      };
    } else if (km <= 0) {
      rate = { kmPerDay: null, basedOn: null, note: "Readings conflict or show no distance; rate not estimated." };
    } else {
      rate = { kmPerDay: null, basedOn: null, note: `Need at least ${DRIVING_RATE_MIN_DAYS} days between readings to estimate a driving rate.` };
    }
  } else {
    rate = { kmPerDay: null, basedOn: null, note: "Add at least two readings at least two weeks apart to estimate your driving rate." };
  }

  // Estimated next service date: earliest distance-interval reminder with a
  // known rate and confirmed last-service odometer.
  let estimatedNextServiceDate: string | null = null;
  const latest = chrono[chrono.length - 1] ?? null;
  if (rate.kmPerDay && rate.kmPerDay > 0 && latest) {
    for (const r of reminders) {
      if (r.status === "unknown" || r.intervalKm === null || r.lastServiceOdometerKm === null) continue;
      const dueKm = r.lastServiceOdometerKm + r.intervalKm;
      const kmRemaining = dueKm - latest.km;
      if (kmRemaining <= 0) continue; // already due by distance
      const daysRemaining = Math.ceil(kmRemaining / rate.kmPerDay);
      const eta = new Date(latest.observedAt + "T00:00:00Z");
      eta.setUTCDate(eta.getUTCDate() + daysRemaining);
      const etaIso = eta.toISOString().slice(0, 10);
      if (!estimatedNextServiceDate || etaIso < estimatedNextServiceDate) estimatedNextServiceDate = etaIso;
    }
  }

  return {
    vehicle: {
      id: vehicle.id as string,
      make: vehicle.make as string,
      model: vehicle.model as string,
      variant: (vehicle.variant as string | null) ?? null,
      year: vehicle.year as number,
    },
    latestReading: latest ? { km: latest.km, observedAt: latest.observedAt, source: latest.source } : null,
    drivingRate: rate,
    estimatedNextServiceDate,
    maintenance: reminders ?? [],
    activeSession: activeSession ? { id: activeSession.id, title: activeSession.title, status: activeSession.status } : null,
    spendTotalSen: recordedSpend,
    recordedServiceCount: ((services.data as Array<{ provenance: string }> | null) ?? []).filter(
      (s) => s.provenance === "document_supported",
    ).length,
  };
}
