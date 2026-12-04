import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { listVehicles } from "@/features/garage/services/vehicles";
import { EmptyState, ErrorState } from "@/components/shared/states";


export default async function AppOverviewPage() {
  const user = await requireAuthenticatedUser();

  let vehiclesError: string | null = null;
  let vehicles: Awaited<ReturnType<typeof listVehicles>> = [];
  try {
    vehicles = await listVehicles();
  } catch {
    vehiclesError = "Could not load your vehicles. Please try again later.";
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold text-ink">Your overview</h1>
        <p className="mt-1 text-sm text-titanium">
          Signed in as {user.email}
        </p>
      </header>

      {vehiclesError && <ErrorState message={vehiclesError} />}

      <section aria-labelledby="vehicles-heading">
        <h2 id="vehicles-heading" className="text-base font-semibold text-ink">
          Vehicles
        </h2>
        {!vehiclesError && vehicles.length === 0 && (
          <div className="mt-2">
            <EmptyState message="No vehicles yet. The Garage module (vehicle management) is being built. Vehicle creation via API is available at POST /api/v1/vehicles." />
          </div>
        )}
        {vehicles.length > 0 && (
          <ul className="mt-2 flex flex-col gap-2">
            {vehicles.map((v) => (
              <li
                key={v.id}
                className="rounded-card border border-line bg-white p-4 text-sm"
              >
                <span className="font-medium text-ink">
                  {v.make} {v.model}
                </span>
                {v.variant && <span className="text-titanium"> {v.variant}</span>}
                <span className="tabular text-titanium"> · {v.year}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="modules-heading">
        <h2 id="modules-heading" className="text-base font-semibold text-ink">
          Modules
        </h2>
        <ul className="mt-2 grid gap-2 sm:grid-cols-2">
          {[
            { href: "/app/garage", name: "Garage", desc: "Vehicle, mileage and history" },
            { href: "/app/verify", name: "Verify", desc: "Quotation review and evidence" },
            { href: "/app/repair", name: "Repair", desc: "Session lifecycle and acceptance" },
            { href: "/app/protect", name: "Protect", desc: "Invoice comparison" },
          ].map((m) => (
            <li key={m.href} className="rounded-card border border-line bg-white p-4">
              <Link href={m.href} className="text-sm font-medium text-ink hover:underline">
                {m.name} →
              </Link>
              <p className="mt-0.5 text-xs text-titanium">{m.desc} — scaffold, not yet implemented.</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
