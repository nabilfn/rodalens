import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { listVehicles } from "@/features/garage/services/vehicles";
import { latestReading } from "@/features/garage/services/odometer";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { AddVehicleForm } from "@/features/garage/components/vehicle-forms";

export default async function GaragePage() {
  await requireAuthenticatedUser();

  let vehicles: Awaited<ReturnType<typeof listVehicles>> = [];
  let loadError: string | null = null;
  try {
    vehicles = await listVehicles();
  } catch {
    loadError = "Could not load your garage. Please try again later.";
  }

  const readings = await Promise.all(
    vehicles.map(async (v) => ({ vehicleId: v.id, reading: await latestReading(v.id).catch(() => null) })),
  );

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold text-ink">Garage</h1>
        <p className="mt-1 text-sm text-titanium">
          Your vehicles, actual mileage and service history.
        </p>
      </header>

      {loadError && <ErrorState message={loadError} />}

      {!loadError && vehicles.length === 0 && (
        <EmptyState message="No vehicles yet. Add your first vehicle below — details can be edited later." />
      )}

      {vehicles.length > 0 && (
        <ul className="flex flex-col gap-3">
          {vehicles.map((v) => {
            const reading = readings.find((r) => r.vehicleId === v.id)?.reading ?? null;
            return (
              <li key={v.id} className="rounded-card border border-line bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link href={`/app/garage/${v.id}`} className="text-base font-medium text-ink hover:underline">
                      {v.make} {v.model}
                      {v.variant && <span className="text-titanium"> {v.variant}</span>}
                    </Link>
                    <p className="tabular mt-1 text-sm text-titanium">
                      {reading
                        ? `${reading.km.toLocaleString("en-MY")} km · confirmed ${reading.observedAt}`
                        : "No mileage recorded yet"}
                    </p>
                  </div>
                  <Link
                    href={`/app/garage/${v.id}`}
                    className="inline-flex min-h-11 items-center rounded-control border border-line bg-white px-3 py-2 text-sm font-medium text-ink hover:bg-offwhite"
                  >
                    Open
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section aria-labelledby="add-vehicle-heading" className="rounded-card border border-line bg-white p-6">
        <h2 id="add-vehicle-heading" className="text-base font-semibold text-ink">
          Add a vehicle
        </h2>
        <div className="mt-4">
          <AddVehicleForm />
        </div>
      </section>
    </div>
  );
}
