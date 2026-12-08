import { cookies } from "next/headers";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getMaintenanceReminders } from "@/features/garage/services/maintenance";
import { PageHeader, Card, EmptyState, StatusChip, SectionHeading } from "@/components/shared/ui";

const CATEGORY_LABELS: Record<string, string> = {
  engine_oil: "Engine oil", oil_filter: "Oil filter", air_filter: "Air filter",
  cabin_filter: "Cabin filter", transmission_fluid: "Transmission fluid",
  brake_pad_front: "Brake pads (front)", brake_pad_rear: "Brake pads (rear)",
  brake_fluid: "Brake fluid", coolant: "Coolant", tyre_rotation: "Tyre rotation",
  tyre_replacement: "Tyre replacement", battery: "Battery", labour: "Labour",
  other: "Other",
};

export default async function MaintenancePage() {
  await connection(); // per-request data (dates, session-scoped queries)
  const supabase = await createSupabaseServerClient();
  const cookieStore = await cookies();
  const requested = cookieStore.get("rl_vehicle")?.value ?? null;

  const { data: vehicles } = await supabase
    .from("vehicles")
    .select("id, make, model, variant, year")
    .is("archived_at", null)
    .order("created_at", { ascending: true });
  const list = (vehicles ?? []) as Array<{ id: string; make: string; model: string; variant: string | null; year: number }>;
  const active = list.find((v) => v.id === requested) ?? list[0] ?? null;

  if (!active) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader kicker="Vehicle care" title="Maintenance" />
        <EmptyState title="No vehicles yet" message="Add a vehicle to see maintenance due statuses based on sourced intervals." />
      </div>
    );
  }

  const reminders = await getMaintenanceReminders(active.id).catch(() => null);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        kicker="Vehicle care"
        title="Maintenance"
        subtitle={`Due statuses for ${active.make} ${active.model} from verified interval rules — whichever of distance or time comes first applies.`}
      />

      {!reminders && <Card><p className="text-sm text-danger">Could not compute maintenance reminders. Please try again later.</p></Card>}
      {reminders && reminders.length === 0 && (
        <EmptyState
          title="No verified rules for this model"
          message={`Due tracking appears once sourced interval rules exist for ${active.make} ${active.model}. Rules are imported by the RodaLens team from official schedules.`}
        />
      )}

      {reminders && reminders.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeading title="Tracked items" />
          <ul className="flex flex-col gap-3">
            {reminders.map((r) => {
              const tone = r.status === "due" ? "warning" : r.status === "upcoming" ? "info" : r.status === "ok" ? "success" : "neutral";
              const icon = r.status === "due" ? "●" : r.status === "upcoming" ? "◐" : r.status === "ok" ? "✓" : "?";
              const label = r.status === "due" ? "Due now" : r.status === "upcoming" ? "Upcoming" : r.status === "ok" ? "In interval" : "Unknown";
              return (
                <li key={r.ruleId ?? r.categoryCode}>
                  <Card className="!p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-ink">{CATEGORY_LABELS[r.categoryCode] ?? r.categoryCode}</p>
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {r.status === "unknown"
                            ? "No service recorded — record the last service to enable tracking"
                            : `Last recorded ${r.lastServiceDate}${r.lastServiceOdometerKm !== null ? ` @ ${r.lastServiceOdometerKm.toLocaleString("en-MY")} km` : ""}`}
                          {r.distanceSinceKm !== null && ` · ${r.distanceSinceKm.toLocaleString("en-MY")} km since`}
                          {r.monthsSince !== null && ` · ${r.monthsSince} mo since`}
                        </p>
                        {r.status !== "unknown" && (r.estimatedDueKm !== null || r.estimatedDueDate !== null) && (
                          <p className="mt-1 text-xs text-ink-soft">
                            Estimate: {r.estimatedDueKm !== null && `${r.estimatedDueKm.toLocaleString("en-MY")} km`}
                            {r.estimatedDueKm !== null && r.estimatedDueDate !== null && " / "}
                            {r.estimatedDueDate !== null && r.estimatedDueDate} (estimates — not confirmed readings)
                          </p>
                        )}
                      </div>
                      <StatusChip tone={tone as "warning" | "info" | "success" | "neutral"} icon={icon} label={label} />
                    </div>
                    <p className="mt-2 text-xs text-ink-soft">
                      Interval: {r.intervalKm !== null ? `${r.intervalKm.toLocaleString("en-MY")} km` : "—"}
                      {r.intervalKm !== null && r.intervalMonths !== null && " or "}
                      {r.intervalMonths !== null ? `${r.intervalMonths} months` : ""}
                      {" · "}Source: {r.sourceTitle}
                      {r.sourceUrl && (
                        <> · <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">official schedule</a></>
                      )}
                    </p>
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
