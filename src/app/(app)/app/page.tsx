import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { listVehicles } from "@/features/garage/services/vehicles";
import { latestReading } from "@/features/garage/services/odometer";
import { listSessions } from "@/features/repair/services/sessions";
import { EmptyState, ErrorState } from "@/components/shared/states";

export default async function AppOverviewPage() {
  const user = await requireAuthenticatedUser();

  let vehicles: Awaited<ReturnType<typeof listVehicles>> = [];
  let sessions: Awaited<ReturnType<typeof listSessions>> = [];
  let vehiclesError: string | null = null;
  try {
    vehicles = await listVehicles();
  } catch {
    vehiclesError = "Could not load your vehicles. Please try again later.";
  }
  try {
    sessions = await listSessions();
  } catch {
    sessions = [];
  }

  const readings = await Promise.all(
    vehicles.map(async (v) => ({
      vehicleId: v.id,
      reading: await latestReading(v.id).catch(() => null),
    })),
  );
  const openSessions = sessions.filter((s) => !["closed", "cancelled"].includes(s.status));

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold text-ink">Your overview</h1>
        <p className="mt-1 text-sm text-titanium">Signed in as {user.email}</p>
      </header>

      {vehiclesError && <ErrorState message={vehiclesError} />}

      <section aria-labelledby="vehicles-heading">
        <div className="flex items-baseline justify-between">
          <h2 id="vehicles-heading" className="text-base font-semibold text-ink">Vehicles</h2>
          <Link href="/app/garage" className="text-sm text-ink underline">Garage →</Link>
        </div>
        {!vehiclesError && vehicles.length === 0 && (
          <div className="mt-2">
            <EmptyState message="No vehicles yet. Add your first vehicle in the Garage to begin." />
          </div>
        )}
        {vehicles.length > 0 && (
          <ul className="mt-2 flex flex-col gap-2">
            {vehicles.map((v) => {
              const reading = readings.find((r) => r.vehicleId === v.id)?.reading ?? null;
              return (
                <li key={v.id} className="rounded-card border border-line bg-white p-4 text-sm">
                  <Link href={`/app/garage/${v.id}`} className="font-medium text-ink hover:underline">
                    {v.make} {v.model}{v.variant ? ` ${v.variant}` : ""}
                  </Link>
                  <span className="tabular ml-2 text-titanium">
                    {reading ? `${reading.km.toLocaleString("en-MY")} km · ${reading.observedAt}` : "no mileage recorded"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="sessions-heading">
        <div className="flex items-baseline justify-between">
          <h2 id="sessions-heading" className="text-base font-semibold text-ink">
            Open repairs {openSessions.length > 0 && <span className="text-titanium">({openSessions.length})</span>}
          </h2>
          <Link href="/app/repair" className="text-sm text-ink underline">Repair →</Link>
        </div>
        {openSessions.length === 0 && (
          <div className="mt-2">
            <EmptyState message="No open repairs. Start a session when you receive a quotation." />
          </div>
        )}
        {openSessions.length > 0 && (
          <ul className="mt-2 flex flex-col gap-2">
            {openSessions.map((s) => (
              <li key={s.id} className="rounded-card border border-line bg-white p-4 text-sm">
                <Link href={`/app/repair/${s.id}`} className="font-medium text-ink hover:underline">{s.title}</Link>
                <span className="ml-2 rounded-control bg-offwhite px-2 py-0.5 text-xs text-ink ring-1 ring-line">{s.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs text-titanium">
        RodaLens is informational: it does not diagnose faults or guarantee prices. Assessments use curated evidence only — where evidence is insufficient, that is stated.
      </p>
    </div>
  );
}
