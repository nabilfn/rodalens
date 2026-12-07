import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { KNOWN_CATEGORY_CODES } from "@/lib/validation/schemas";

/**
 * F04 expense intelligence — documented accounting treatment:
 *
 * A completed repair creates document-supported service records, each linked
 * to exactly one invoice line (unique source_invoice_line_id). Those records
 * are the single source of truth for recorded spend: the invoice total is NOT
 * added separately, and quotes are never counted as spend.
 *
 * - document_supported records with cost_sen: counted exactly once each.
 * - self_reported records with cost_sen: counted (owner-entered history).
 * - records with null cost: unclassified/missing — shown as coverage gap, never as RM0.
 * - Unknown categories: bucket "other_uncategorised" only if the category is
 *   outside the canonical set; canonical set otherwise.
 * - Signed invoice adjustments (tax/discount) are already reflected in the
 *   per-line cost written at writeback time (cost = line total), so no extra
 *   adjustment pass is applied here.
 */

export interface ExpenseFilters {
  vehicleId?: string; // omitted = all vehicles
  from?: string;      // YYYY-MM-DD
  to?: string;
}

export interface ExpenseRecord {
  id: string;
  vehicleId: string;
  serviceDate: string;
  categoryCode: string;
  description: string;
  costSen: number | null;
  provenance: string;
  vehicleLabel: string;
}

export interface ExpenseSummary {
  records: ExpenseRecord[];
  totalSen: number;            // sum of non-null costs
  recordsWithoutCost: number;  // coverage gap, never counted as 0
  byCategory: Array<{ categoryCode: string; totalSen: number; count: number }>;
  byMonth: Array<{ month: string; totalSen: number; count: number }>;
  costPerKm: number | null;    // only with confirmed compatible start/end mileage
  coverage: { from: string | null; to: string | null };
}

export async function getExpenses(filters: ExpenseFilters): Promise<ExpenseSummary> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("service_records")
    .select("id, vehicle_id, service_date, category_code, description, cost_sen, provenance")
    .order("service_date", { ascending: false });

  if (filters.vehicleId) {
    // Ownership + vehicle link validated via composite FK in DB; also verify the vehicle is the caller's:
    const { data: vehicle } = await supabase
      .from("vehicles")
      .select("id, owner_id")
      .eq("id", filters.vehicleId)
      .maybeSingle();
    if (!vehicle || vehicle.owner_id !== user.id) {
      throw new ApiError("NOT_FOUND", "Vehicle not found.");
    }
    query = query.eq("vehicle_id", filters.vehicleId);
  }
  if (filters.from) query = query.gte("service_date", filters.from);
  if (filters.to) query = query.lte("service_date", filters.to);

  const { data: rowsRaw, error } = await query;
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not load expenses.");
  const rows = (rowsRaw ?? []) as Array<{
    id: string; vehicle_id: string; service_date: string; category_code: string;
    description: string; cost_sen: number | null; provenance: string;
  }>;

  // Vehicle labels for the all-vehicles view (own vehicles only).
  const { data: ownVehicles } = await supabase
    .from("vehicles")
    .select("id, make, model")
    .order("created_at", { ascending: true });
  const vehicleLabels = new Map<string, string>(
    ((ownVehicles ?? []) as Array<{ id: string; make: string; model: string }>).map((v) => [v.id, `${v.make} ${v.model}`]),
  );

  const records: ExpenseRecord[] = rows
    .filter((r) => vehicleLabels.has(r.vehicle_id)) // cross-owner defence in depth
    .map((r) => ({
      id: r.id,
      vehicleId: r.vehicle_id,
      serviceDate: r.service_date,
      categoryCode: (KNOWN_CATEGORY_CODES as readonly string[]).includes(r.category_code) ? r.category_code : "other_uncategorised",
      description: r.description,
      costSen: r.cost_sen,
      provenance: r.provenance,
      vehicleLabel: vehicleLabels.get(r.vehicle_id) ?? "",
    }));

  const totalSen = records.reduce((acc, r) => acc + (r.costSen ?? 0), 0);
  const recordsWithoutCost = records.filter((r) => r.costSen === null).length;

  const catMap = new Map<string, { totalSen: number; count: number }>();
  for (const r of records) {
    if (r.costSen === null) continue;
    const cur = catMap.get(r.categoryCode) ?? { totalSen: 0, count: 0 };
    cur.totalSen += r.costSen;
    cur.count += 1;
    catMap.set(r.categoryCode, cur);
  }
  const byCategory = [...catMap.entries()]
    .map(([categoryCode, v]) => ({ categoryCode, ...v }))
    .sort((a, b) => b.totalSen - a.totalSen);

  const monthMap = new Map<string, { totalSen: number; count: number }>();
  for (const r of records) {
    if (r.costSen === null) continue;
    const month = r.serviceDate.slice(0, 7);
    const cur = monthMap.get(month) ?? { totalSen: 0, count: 0 };
    cur.totalSen += r.costSen;
    cur.count += 1;
    monthMap.set(month, cur);
  }
  const byMonth = [...monthMap.entries()]
    .map(([month, v]) => ({ month, ...v }))
    .sort((a, b) => a.month.localeCompare(b.month));

  // Cost/km: only with confirmed compatible start/end mileage and positive distance.
  let costPerKm: number | null = null;
  const { data: readings } = await supabase
    .from("odometer_readings")
    .select("vehicle_id, km, observed_at")
    .order("observed_at", { ascending: true });
  const scopedReadings = ((readings ?? []) as Array<{ vehicle_id: string; km: number; observed_at: string }>).filter(
    (r) => (filters.vehicleId ? r.vehicle_id === filters.vehicleId : vehicleLabels.has(r.vehicle_id)),
  );
  const dated = scopedReadings.filter(
    (r) => (!filters.from || r.observed_at >= filters.from) && (!filters.to || r.observed_at <= filters.to),
  );
  if (dated.length >= 2) {
    const first = dated[0];
    const last = dated[dated.length - 1];
    const km = last.km - first.km;
    if (km > 0 && totalSen > 0) {
      // RM per km (convert sen → RM before dividing).
      costPerKm = Math.round((totalSen / 100 / km) * 100) / 100;
    }
  }

  return {
    records,
    totalSen,
    recordsWithoutCost,
    byCategory,
    byMonth,
    costPerKm,
    coverage: {
      from: records.length ? records[records.length - 1].serviceDate : null,
      to: records.length ? records[0].serviceDate : null,
    },
  };
}
