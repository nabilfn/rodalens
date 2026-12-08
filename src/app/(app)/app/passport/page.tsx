import { cookies } from "next/headers";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, Card, EmptyState, SectionHeading, StatusChip, btnSecondary } from "@/components/shared/ui";
import { getPassport } from "@/features/passport/services/passport";
import { formatRm } from "@/lib/validation/schemas";

export default async function PassportPage() {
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
        <PageHeader kicker="Vehicle care" title="History & Passport" />
        <EmptyState title="No vehicles yet" message="Add a vehicle to build its history." />
      </div>
    );
  }

  const passport = await getPassport(active.id);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        kicker="Vehicle care"
        title="History & Passport"
        subtitle={`Chronological record of ${passport.vehicle.make} ${passport.vehicle.model}${passport.vehicle.variant ? ` ${passport.vehicle.variant}` : ""} (${passport.vehicle.year}). Corrections appear as history — nothing is silently rewritten.`}
        actions={<a href={`/api/v1/vehicles/${active.id}/passport`} className={btnSecondary} download>Export PDF</a>}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card><p className="kicker">Events</p><p className="tabular mt-1 text-2xl font-semibold">{passport.events.length}</p></Card>
        <Card><p className="kicker">Latest mileage</p><p className="tabular mt-1 text-2xl font-semibold">{passport.latestKm !== null ? `${passport.latestKm.toLocaleString("en-MY")} km` : "—"}</p></Card>
        <Card><p className="kicker">Recorded spend</p><p className="tabular mt-1 text-2xl font-semibold">{formatRm(passport.recordedSpendSen)}</p></Card>
        <Card><p className="kicker">Coverage</p><p className="mt-1 text-sm font-medium">{passport.coverage.from ? `${passport.coverage.from} → ${passport.coverage.to}` : "—"}</p></Card>
      </div>

      <section className="flex flex-col gap-3">
        <SectionHeading title="Timeline" />
        {passport.events.length === 0 ? (
          <EmptyState title="No history yet" message="Service records and mileage readings appear here chronologically." />
        ) : (
          <ol className="relative flex flex-col gap-0 border-l border-line pl-6">
            {passport.events.map((ev) => (
              <li key={ev.ref} className="relative pb-6">
                <span
                  aria-hidden="true"
                  className={`absolute -left-[31px] flex h-4 w-4 items-center justify-center rounded-full text-[9px] ${
                    ev.type === "service" ? "bg-obsidian text-white" : "bg-volt text-obsidian"
                  }`}
                >
                  {ev.type === "service" ? "S" : "O"}
                </span>
                <p className="text-sm font-medium text-ink">{ev.title}</p>
                <p className="tabular mt-0.5 text-xs text-ink-soft">
                  {ev.date}
                  {ev.mileageKm !== null && ` · ${ev.mileageKm.toLocaleString("en-MY")} km`}
                  {ev.costSen !== null && ` · ${formatRm(ev.costSen)}`}
                </p>
                <p className="mt-1"><StatusChip
                  tone={ev.provenance === "document_supported" ? "success" : "neutral"}
                  icon={ev.provenance === "document_supported" ? "📄" : "✎"}
                  label={ev.provenance === "document_supported" ? "Document-supported (owner upload)" : "Owner-recorded"}
                /></p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className="text-xs text-ink-soft">
        An uploaded document is not independent verification, and your approval is not a workshop confirmation. The
        exported PDF states the same disclaimer.
      </p>
    </div>
  );
}
