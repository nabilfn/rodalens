import { cookies } from "next/headers";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getDashboard } from "@/features/garage/services/dashboard";
import {
  PageHeader, Card, Metric, StatusChip, SectionHeading, EmptyState, btnPrimary, btnLime, btnSecondary,
} from "@/components/shared/ui";
import { connection } from "next/server";
import Link from "next/link";

export default async function HomePage() {
  await connection(); // per-request data (dates, session-scoped queries)
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const cookieStore = await cookies();
  const requested = cookieStore.get("rl_vehicle")?.value ?? null;

  const { data: vehicles } = await supabase
    .from("vehicles")
    .select("id, make, model, variant, year")
    .is("archived_at", null)
    .order("created_at", { ascending: true });
  const list = (vehicles ?? []) as Array<{ id: string; make: string; model: string; variant: string | null; year: number }>;

  if (list.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader kicker="Home" title={`Welcome, ${user.email?.split("@")[0]}`} subtitle="Your vehicle ownership command centre." />
        <EmptyState
          title="Add your first vehicle"
          message="RodaLens tracks mileage, maintenance and service spending per vehicle. Everything starts here."
          action={<Link href="/app/garage" className={btnPrimary}>Go to Garage</Link>}
        />
      </div>
    );
  }

  const activeId = list.find((v) => v.id === requested)?.id ?? list[0].id;
  const dash = await getDashboard(activeId);
  const dueItems = dash.maintenance.filter((m) => m.status === "due");
  const upcoming = dash.maintenance.filter((m) => m.status === "upcoming");
  const nextDue = dueItems[0] ?? upcoming[0] ?? null;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        kicker="Home"
        title={`${dash.vehicle.make} ${dash.vehicle.model}${dash.vehicle.variant ? ` ${dash.vehicle.variant}` : ""}`}
        subtitle={`Active vehicle · ${dash.vehicle.year} · switch vehicles in the sidebar`}
        actions={
          <>
            <Link href="/app/verify" className={btnLime}>Scan quotation</Link>
            <Link href={`/app/garage/${dash.vehicle.id}`} className={btnSecondary}>Open Garage</Link>
          </>
        }
      />

      {/* Key metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric
          label="Latest mileage"
          value={dash.latestReading ? `${dash.latestReading.km.toLocaleString("en-MY")} km` : "—"}
          sub={dash.latestReading ? `Confirmed ${dash.latestReading.observedAt}` : "No reading recorded"}
        />
        <Metric
          label="Driving rate"
          value={dash.drivingRate.kmPerDay ? `${dash.drivingRate.kmPerDay} km/day` : "—"}
          sub={dash.drivingRate.note ? (dash.drivingRate.note.length > 60 ? dash.drivingRate.note.slice(0, 60) + "…" : dash.drivingRate.note) : undefined}
          tone="default"
        />
        <Metric
          label="Next service (est.)"
          value={dash.estimatedNextServiceDate ?? "—"}
          sub={dash.estimatedNextServiceDate ? "Estimate from your driving rate — not a confirmed date" : "Unknown without enough readings"}
        />
        <Metric
          label="Recorded spend"
          value={`RM${(dash.spendTotalSen / 100).toLocaleString("en-MY", { minimumFractionDigits: 2 })}`}
          sub={`${dash.recordedServiceCount} document-supported record${dash.recordedServiceCount === 1 ? "" : "s"}`}
        />
      </div>

      {/* Maintenance strip */}
      <section className="flex flex-col gap-3">
        <SectionHeading
          title="Maintenance"
          action={<Link href="/app/maintenance" className="text-sm text-ink underline">All items →</Link>}
        />
        {dash.maintenance.length === 0 ? (
          <EmptyState
            title="No maintenance rules for this model yet"
            message="Due tracking appears once verified interval rules exist for your vehicle's make and model."
          />
        ) : nextDue ? (
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <StatusChip
                  tone={nextDue.status === "due" ? "warning" : "info"}
                  icon={nextDue.status === "due" ? "●" : "○"}
                  label={nextDue.status === "due" ? "Due now" : "Upcoming"}
                />
                <p className="mt-2 text-sm font-medium text-ink">{nextDue.categoryCode.replace(/_/g, " ")}</p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {nextDue.basis !== "none" ? `${nextDue.basis} interval ${nextDue.status === "due" ? "reached" : "approaching"}` : "No recorded history"}
                  {nextDue.estimatedDueDate && ` · est. ${nextDue.estimatedDueDate}`}
                </p>
              </div>
              <Link href="/app/maintenance" className={btnSecondary}>Review</Link>
            </div>
          </Card>
        ) : (
          <Card>
            <StatusChip tone="success" icon="✓" label="All in interval" />
            <p className="mt-2 text-sm text-ink">Every tracked item is within its sourced interval.</p>
          </Card>
        )}
      </section>

      {/* Active repair + quick actions */}
      <section className="grid gap-4 md:grid-cols-2">
        <Card>
          <p className="kicker">Active repair</p>
          {dash.activeSession ? (
            <>
              <p className="mt-2 text-sm font-medium text-ink">{dash.activeSession.title}</p>
              <StatusChip tone="info" label={dash.activeSession.status} />
              <div className="mt-3">
                <Link href={`/app/repair/${dash.activeSession.id}`} className={btnSecondary}>Open session</Link>
              </div>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-ink-soft">No repair in progress.</p>
              <div className="mt-3">
                <Link href="/app/repair" className={btnSecondary}>Start a session</Link>
              </div>
            </>
          )}
        </Card>
        <Card>
          <p className="kicker">Quick actions</p>
          <div className="mt-3 flex flex-col gap-2">
            <Link href={`/app/garage/${dash.vehicle.id}`} className={btnSecondary}>Update mileage</Link>
            <Link href="/app/verify" className={btnSecondary}>Enter a quotation</Link>
            <Link href={`/app/garage/${dash.vehicle.id}#history-heading`} className={btnSecondary}>Log a service</Link>
          </div>
        </Card>
      </section>
    </div>
  );
}
