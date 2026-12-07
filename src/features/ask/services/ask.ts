import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { getAiAdapter } from "@/lib/ai/adapter";
import { askResultSchema } from "@/lib/ai/adapter";
import { getMaintenanceReminders } from "@/features/garage/services/maintenance";
import { listOdometer } from "@/features/garage/services/odometer";
import { listServiceRecords } from "@/features/garage/services/service-records";
import { getExpenses } from "@/features/garage/services/expenses";

/**
 * F07 Ask RodaLens — grounded vehicle-aware assistant.
 *
 * Retrieval: bounded, structured server-side queries over the owner's own
 * records (no embeddings, no raw documents). Only the fields required to
 * answer are sent to ILMU. Every source carries a REF id; returned citations
 * are validated against the allowlist before display.
 *
 * Contract: no writes, no diagnosis, no price invention, no safety assurances.
 * History is ephemeral (no persistence).
 */

export interface AskSource {
  ref: string;
  kind: string;
  label: string;
  detail: string;
  href?: string;
}

export interface AskResponse {
  answer: string;
  sources: AskSource[];
  warnings: string[];
}

const QUESTION_MAX = 500;

export async function askRodaLens(
  vehicleId: string,
  question: string,
): Promise<AskResponse> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  if (question.trim().length === 0 || question.length > QUESTION_MAX) {
    throw new ApiError("VALIDATION_ERROR", `Ask a question of up to ${QUESTION_MAX} characters.`);
  }

  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("id, owner_id, make, model, variant, year")
    .eq("id", vehicleId)
    .maybeSingle();
  if (!vehicle || vehicle.owner_id !== user.id) throw new ApiError("NOT_FOUND", "Vehicle not found.");

  // Bounded retrieval
  const [reminders, readings, services, expenses] = await Promise.all([
    getMaintenanceReminders(vehicleId).catch(() => []),
    listOdometer(vehicleId).catch(() => []),
    listServiceRecords(vehicleId).catch(() => []),
    getExpenses({ vehicleId }).catch(() => null),
  ]);

  const sources: AskSource[] = [];
  const contextLines: string[] = [];

  contextLines.push(`VEHICLE: ${vehicle.make} ${vehicle.model}${vehicle.variant ? ` ${vehicle.variant}` : ""} (${vehicle.year})`);

  const latest = readings[0] ?? null;
  if (latest) {
    sources.push({ ref: "REF-ODO", kind: "odometer", label: "Latest confirmed mileage", detail: `${latest.km.toLocaleString("en-MY")} km on ${latest.observedAt} (${latest.source})` });
    contextLines.push(`LATEST CONFIRMED ODOMETER: ${latest.km} km on ${latest.observedAt} (source: ${latest.source}) [REF-ODO]`);
  } else {
    contextLines.push("LATEST CONFIRMED ODOMETER: none recorded");
  }

  reminders.slice(0, 5).forEach((r, i) => {
    const ref = `REF-RULE-${i}`;
    sources.push({ ref, kind: "maintenance_rule", label: `${r.categoryCode.replace(/_/g, " ")} — ${r.status}`, detail: `Interval ${r.intervalKm ?? "?"} km / ${r.intervalMonths ?? "?"} months. Source: ${r.sourceTitle}. ${r.status === "unknown" ? "No history recorded." : `Last service ${r.lastServiceDate ?? "unknown"}.`}`, href: "/app/maintenance" });
    contextLines.push(`MAINTENANCE [${ref}]: ${r.categoryCode} — status ${r.status}, interval ${r.intervalKm ?? "?"}km/${r.intervalMonths ?? "?"}mo, last service ${r.lastServiceDate ?? "none recorded"}, source: ${r.sourceTitle}`);
  });

  services.slice(0, 8).forEach((s, i) => {
    const ref = `REF-SVC-${i}`;
    sources.push({ ref, kind: "service_record", label: s.description.slice(0, 60), detail: `${s.serviceDate}${s.odometerKm !== null ? ` @ ${s.odometerKm} km` : ""}${s.costSen !== null ? ` · RM${(s.costSen / 100).toFixed(2)}` : ""} (${s.provenance})`, href: `/app/garage/${vehicleId}` });
    contextLines.push(`SERVICE [${ref}]: ${s.serviceDate} — ${s.description}, category ${s.categoryCode}, odometer ${s.odometerKm ?? "unknown"}, cost ${s.costSen !== null ? (s.costSen / 100).toFixed(2) + " RM" : "unknown"}, provenance ${s.provenance}`);
  });

  if (expenses && expenses.totalSen > 0) {
    sources.push({ ref: "REF-EXP", kind: "expenses", label: "Recorded spend (all time)", detail: `RM${(expenses.totalSen / 100).toFixed(2)} across ${expenses.records.length} records`, href: "/app/expenses" });
    contextLines.push(`EXPENSES [REF-EXP]: total recorded RM${(expenses.totalSen / 100).toFixed(2)} from ${expenses.records.length} service records; ${expenses.recordsWithoutCost} records without cost.`);
  }

  if (sources.length === 0) {
    // Only vehicle context — nothing to ground on for most questions
    return {
      answer:
        "I don't have enough records yet to answer questions about this vehicle. Add a mileage reading or a service record in the Garage, then ask again.",
      sources: [],
      warnings: ["insufficient_data"],
    };
  }

  const adapter = getAiAdapter();
  const raw = await adapter.answerQuestion({
    question,
    context: contextLines.join("\n"),
    language: /[\u4e00-\u9fff]|apa|adakah|bilakah|berapa|kenapa|bila|servis|minyak/i.test(question) ? "mixed" : "en",
  });

  // Validate returned citations against the allowlist.
  const allowed = new Set(sources.map((s) => s.ref));
  const validIds = raw.sourceIds.filter((id) => allowed.has(id));
  const cited = validIds.length > 0 ? validIds : sources.slice(0, 2).map((s) => s.ref);

  return {
    answer: raw.answer,
    sources: sources.filter((s) => cited.includes(s.ref)),
    warnings: [],
  };
}
