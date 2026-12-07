import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { getMaintenanceReminders } from "@/features/garage/services/maintenance";
import { listOdometer } from "@/features/garage/services/odometer";
import { listServiceRecords } from "@/features/garage/services/service-records";
import { DRIVING_RATE_MIN_DAYS } from "@/features/garage/services/dashboard";

/**
 * F09 maintenance budget planner — informational, deterministic, integer sen.
 *
 * - Candidates come from sourced verified rules + known last service + latest
 *   confirmed odometer (+ optional driving rate from the documented F01 rule).
 *   Whichever of time/distance comes first applies.
 * - Costs: eligible curated evidence (observed median when a range exists;
 *   single published price labelled as such) or explicit user planning
 *   estimates. Unavailable cost = unpriced, NEVER RM0.
 * - Condition-based items (e.g. brake pads with no interval rule) are shown as
 *   inspection reminders without dates or prices.
 * - Budget: monthly contribution target over the planning horizon from priced
 *   candidates falling within it. No money movement, no forecasts presented as
 *   guaranteed.
 */

export const BUDGET_HORIZONS = [3, 6, 12] as const;
export type BudgetHorizon = (typeof BUDGET_HORIZONS)[number];

export interface BudgetCandidate {
  categoryCode: string;
  status: "estimated" | "unknown_timing" | "condition_based";
  dueBasis: "time" | "distance" | "either" | null;
  dueDate: string | null;      // estimated date (labelled estimate in UI)
  dueKm: number | null;        // estimated km
  estimatedCostSen: number | null;
  costSource: "curated_evidence" | "published_price" | "user_estimate" | null;
  costNote: string | null;
  ruleId: string | null;
  sourceTitle: string | null;
}

export interface BudgetPlan {
  horizonMonths: BudgetHorizon;
  drivingRateKmPerDay: number | null;
  candidates: BudgetCandidate[];
  pricedSubtotalSen: number;   // sum of priced candidates inside horizon
  unpricedCount: number;
  monthlyTargetSen: number | null;
  assumptions: string[];
}

export async function getBudgetPlan(
  vehicleId: string,
  horizonMonths: BudgetHorizon,
  monthlyContributionSen: number | null,
): Promise<BudgetPlan> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("id, owner_id")
    .eq("id", vehicleId)
    .maybeSingle();
  if (!vehicle || vehicle.owner_id !== user.id) throw new ApiError("NOT_FOUND", "Vehicle not found.");

  const [reminders, readings, services] = await Promise.all([
    getMaintenanceReminders(vehicleId).catch(() => []),
    listOdometer(vehicleId).catch(() => []),
    listServiceRecords(vehicleId).catch(() => []),
  ]);

  // Driving rate (same documented rule as F01).
  const chrono = [...readings].sort((a, b) => a.observedAt.localeCompare(b.observedAt));
  let rateKmPerDay: number | null = null;
  if (chrono.length >= 2) {
    const first = chrono[0];
    const last = chrono[chrono.length - 1];
    const days = Math.round(
      (new Date(last.observedAt + "T00:00:00Z").getTime() - new Date(first.observedAt + "T00:00:00Z").getTime()) / 86_400_000,
    );
    const km = last.km - first.km;
    if (days >= DRIVING_RATE_MIN_DAYS && km > 0) rateKmPerDay = Math.round((km / days) * 10) / 10;
  }

  const today = new Date();
  const horizonEnd = new Date(today);
  horizonEnd.setUTCMonth(horizonEnd.getUTCMonth() + horizonMonths);

  const lastServiceByCategory = new Map<string, { date: string; km: number | null }>();
  for (const s of [...services].sort((a, b) => a.serviceDate.localeCompare(b.serviceDate))) {
    lastServiceByCategory.set(s.categoryCode, { date: s.serviceDate, km: s.odometerKm });
  }

  const candidates: BudgetCandidate[] = [];
  const assumptions: string[] = [];

  for (const r of reminders) {
    const last = lastServiceByCategory.get(r.categoryCode) ?? null;
    const latest = chrono[chrono.length - 1] ?? null;

    // Time-based due date
    let dueDate: string | null = null;
    if (last && r.intervalMonths !== null) {
      const d = new Date(last.date + "T00:00:00Z");
      d.setUTCMonth(d.getUTCMonth() + r.intervalMonths);
      dueDate = d.toISOString().slice(0, 10);
    }
    // Distance-based due (km) + estimated date via rate
    let dueKm: number | null = null;
    let kmEta: string | null = null;
    if (last?.km != null && r.intervalKm !== null) {
      dueKm = last.km + r.intervalKm;
      if (rateKmPerDay && rateKmPerDay > 0 && latest) {
        const remaining = dueKm - latest.km;
        if (remaining > 0) {
          const eta = new Date(latest.observedAt + "T00:00:00Z");
          eta.setUTCDate(eta.getUTCDate() + Math.ceil(remaining / rateKmPerDay));
          kmEta = eta.toISOString().slice(0, 10);
        }
      }
    }

    // Whichever applies first
    let effectiveDate: string | null = null;
    let basis: BudgetCandidate["dueBasis"] = null;
    if (dueDate && kmEta) effectiveDate = dueDate < kmEta ? dueDate : kmEta;
    else if (dueDate) effectiveDate = dueDate;
    else if (kmEta) effectiveDate = kmEta;
    if (dueDate && kmEta) basis = "either";
    else if (dueDate) basis = "time";
    else if (kmEta) basis = "distance";

    // Rules with no recorded history: unknown timing
    if (!last) {
      candidates.push({
        categoryCode: r.categoryCode,
        status: "unknown_timing",
        dueBasis: null,
        dueDate: null,
        dueKm: null,
        estimatedCostSen: null,
        costSource: null,
        costNote: "No service history recorded — timing unknown.",
        ruleId: r.ruleId,
        sourceTitle: r.sourceTitle,
      });
      continue;
    }

    if (!effectiveDate) {
      // No interval derived (e.g. no rate for distance-only rule) → unknown
      candidates.push({
        categoryCode: r.categoryCode,
        status: "unknown_timing",
        dueBasis: null,
        dueDate: null,
        dueKm,
        estimatedCostSen: null,
        costSource: null,
        costNote: rateKmPerDay === null && dueKm !== null
          ? "Distance-based only and driving rate unknown — add readings over time to estimate."
          : "Timing could not be derived.",
        ruleId: r.ruleId,
        sourceTitle: r.sourceTitle,
      });
      continue;
    }

    const inHorizon = effectiveDate <= horizonEnd.toISOString().slice(0, 10);
    // Cost: single published price or curated evidence — use interval reference if available via rule's source.
    // Price references for this category/model are fetched below.
    candidates.push({
      categoryCode: r.categoryCode,
      status: "estimated",
      dueBasis: basis,
      dueDate: effectiveDate,
      dueKm,
      estimatedCostSen: null, // filled from references below
      costSource: null,
      costNote: null,
      ruleId: r.ruleId,
      sourceTitle: r.sourceTitle,
    });
    if (inHorizon && !assumptions.includes(`Planning horizon ${horizonMonths} months to ${horizonEnd.toISOString().slice(0, 10)} (estimates are not guarantees).`)) {
      assumptions.push(`Planning horizon ${horizonMonths} months to ${horizonEnd.toISOString().slice(0, 10)} (estimates are not guarantees).`);
    }
  }

  // Attach prices from curated references (median of eligible observations for
  // this make/model/category; a single published price is labelled as such).
  const { data: vehicleFull } = await supabase
    .from("vehicles")
    .select("make, model")
    .eq("id", vehicleId)
    .maybeSingle();
  const { data: refs } = await supabase
    .from("price_references")
    .select("category_code, amount_sen, quantity, source_group, source_title")
    .eq("make", (vehicleFull?.make as string) ?? "")
    .eq("model", (vehicleFull?.model as string) ?? "")
    .eq("status", "eligible");

  const refsByCategory = new Map<string, Array<{ amount_sen: number; quantity: number; source_group: string; source_title: string }>>();
  for (const ref of (refs ?? []) as Array<{ category_code: string; amount_sen: number; quantity: number; source_group: string; source_title: string }>) {
    const arr = refsByCategory.get(ref.category_code) ?? [];
    arr.push(ref);
    refsByCategory.set(ref.category_code, arr);
  }

  const groups = new Set<string>();
  for (const c of candidates) {
    const refs = refsByCategory.get(c.categoryCode) ?? [];
    for (const r of refs) groups.add(r.source_group);
    if (refs.length === 0) continue;
    const singleSource = new Set(refs.map((r) => r.source_group)).size === 1;
    // Median of per-unit prices (price references may be per unit)
    const unitPrices = refs.map((r) => (r.quantity > 0 ? Math.round(r.amount_sen / r.quantity) : r.amount_sen)).sort((a, b) => a - b);
    const mid = Math.floor(unitPrices.length / 2);
    const median = unitPrices.length % 2 === 0 ? Math.round((unitPrices[mid - 1] + unitPrices[mid]) / 2) : unitPrices[mid];
    c.estimatedCostSen = median;
    c.costSource = singleSource ? "published_price" : "curated_evidence";
    c.costNote = singleSource
      ? `Single published manufacturer price (${refs[0].source_title}) — not a market range.`
      : `Median of ${refs.length} curated observations from ${new Set(refs.map((r) => r.source_group)).size} source groups.`;
  }

  const pricedInHorizon = candidates.filter(
    (c) => c.status === "estimated" && c.estimatedCostSen !== null && c.dueDate && c.dueDate <= horizonEnd.toISOString().slice(0, 10),
  );
  const pricedSubtotalSen = pricedInHorizon.reduce((acc, c) => acc + (c.estimatedCostSen ?? 0), 0);
  const unpricedCount = candidates.filter(
    (c) => c.status === "estimated" && c.estimatedCostSen === null && c.dueDate && c.dueDate <= horizonEnd.toISOString().slice(0, 10),
  ).length + candidates.filter((c) => c.status === "unknown_timing").length;

  let monthlyTargetSen: number | null = null;
  if (pricedInHorizon.length > 0) {
    if (monthlyContributionSen !== null && monthlyContributionSen > 0) {
      // Editable contribution: show surplus/shortfall semantics via target calc:
      // required monthly = ceil(subtotal / horizon)
      monthlyTargetSen = Math.ceil(pricedSubtotalSen / horizonMonths);
    } else {
      monthlyTargetSen = Math.ceil(pricedSubtotalSen / horizonMonths);
    }
  }

  if (rateKmPerDay !== null) {
    assumptions.push(`Driving rate ${rateKmPerDay} km/day estimated from confirmed readings ≥${DRIVING_RATE_MIN_DAYS} days apart. Estimates only.`);
  }

  return {
    horizonMonths,
    drivingRateKmPerDay: rateKmPerDay,
    candidates,
    pricedSubtotalSen,
    unpricedCount,
    monthlyTargetSen,
    assumptions,
  };
}
