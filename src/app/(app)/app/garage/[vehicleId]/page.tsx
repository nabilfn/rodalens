import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { getVehicle } from "@/features/garage/services/vehicles";
import { listOdometer } from "@/features/garage/services/odometer";
import { listServiceRecords } from "@/features/garage/services/service-records";
import { getMaintenanceReminders } from "@/features/garage/services/maintenance";
import { ArchiveVehicleButton } from "@/features/garage/components/vehicle-forms";
import { AddReadingForm } from "@/features/garage/components/reading-form";
import { OdometerScanCard } from "@/features/garage/components/odometer-scan-card";
import { AddServiceForm, CategoryLabel } from "@/features/garage/components/service-form";
import { ErrorState, EmptyState } from "@/components/shared/states";
import { Money } from "@/components/shared/forms";
import type { MaintenanceReminderDto } from "@/lib/validation/schemas";

function StatusBadge({ status }: { status: MaintenanceReminderDto["status"] | "ok" }) {
  if (status === "unknown") {
    return (
      <span className="rounded-control bg-offwhite px-2 py-0.5 text-xs font-medium text-titanium">
        Unknown
      </span>
    );
  }
  if (status === "due") {
    return (
      <span className="rounded-control bg-white px-2 py-0.5 text-xs font-medium text-warning ring-1 ring-warning/40">
        ● Due
      </span>
    );
  }
  if (status === "upcoming") {
    return (
      <span className="rounded-control bg-white px-2 py-0.5 text-xs font-medium text-ink ring-1 ring-line">
        Upcoming
      </span>
    );
  }
  return (
    <span className="rounded-control bg-white px-2 py-0.5 text-xs font-medium text-success ring-1 ring-success/30">
      ✓ In interval
    </span>
  );
}

function ReminderCard({ reminder }: { reminder: MaintenanceReminderDto }) {
  const details: string[] = [];
  if (reminder.lastServiceDate) {
    details.push(`Last recorded: ${reminder.lastServiceDate}`);
    if (reminder.lastServiceOdometerKm !== null) {
      details.push(`${reminder.lastServiceOdometerKm.toLocaleString("en-MY")} km`);
    }
    if (reminder.distanceSinceKm !== null) {
      details.push(`${reminder.distanceSinceKm.toLocaleString("en-MY")} km since`);
    }
    if (reminder.monthsSince !== null) {
      details.push(`${reminder.monthsSince} month${reminder.monthsSince === 1 ? "" : "s"} since`);
    }
  } else {
    details.push("No service recorded in RodaLens for this item yet.");
  }

  return (
    <li className="rounded-card border border-line bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-ink">
          <CategoryLabel code={reminder.categoryCode} />
        </span>
        <StatusBadge status={reminder.status} />
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-titanium">
        {details.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
      {reminder.status !== "unknown" && (
        <p className="mt-2 text-xs text-titanium">
          {reminder.basis === "both"
            ? "Both distance and time intervals have been reached."
            : reminder.basis === "distance"
              ? "Distance interval reached."
              : reminder.basis === "time"
                ? "Time interval reached."
                : "Within interval."}
          {reminder.estimatedDueKm !== null && (
            <> Estimated due at {reminder.estimatedDueKm.toLocaleString("en-MY")} km (estimate from the rule interval — not a confirmed reading).</>
          )}
          {reminder.estimatedDueDate !== null && (
            <> Estimated due by {reminder.estimatedDueDate}.</>
          )}
        </p>
      )}
      {reminder.status === "unknown" && (
        <p className="mt-2 text-xs text-titanium">
          {reminder.intervalKm === null && reminder.intervalMonths === null
            ? "No verified interval known for this item and model."
            : "No recorded history — record the last service to enable due tracking."}
        </p>
      )}
      <p className="mt-2 text-xs text-titanium">
        Source: {reminder.sourceTitle}
        {reminder.sourceUrl && (
          <>
            {" · "}
            <a href={reminder.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">
              reference
            </a>
          </>
        )}
      </p>
    </li>
  );
}

export default async function VehicleDetailPage({
  params,
}: {
  params: Promise<{ vehicleId: string }>;
}) {
  const { vehicleId } = await params;
  await requireAuthenticatedUser();

  let vehicle: Awaited<ReturnType<typeof getVehicle>>;
  try {
    vehicle = await getVehicle(vehicleId);
  } catch (error) {
    const status = error instanceof ApiError ? error.code : "INTERNAL_ERROR";
    return (
      <ErrorState
        message={
          status === "NOT_FOUND"
            ? "Vehicle not found. It may belong to another account or has been archived."
            : "Could not load this vehicle. Please try again later."
        }
      />
    );
  }

  const [readings, services, reminders] = await Promise.all([
    listOdometer(vehicleId).catch(() => null),
    listServiceRecords(vehicleId).catch(() => null),
    getMaintenanceReminders(vehicleId).catch(() => null),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-titanium">Vehicle</p>
          <h1 className="text-xl font-semibold text-ink">
            {vehicle.make} {vehicle.model}
            {vehicle.variant && <span className="text-titanium"> {vehicle.variant}</span>}
            <span className="tabular ml-2 text-base font-normal text-titanium">{vehicle.year}</span>
          </h1>
        </div>
        <ArchiveVehicleButton vehicleId={vehicle.id} />
      </header>

      <section aria-labelledby="mileage-heading">
        <h2 id="mileage-heading" className="text-base font-semibold text-ink">
          Mileage
        </h2>
        <p className="mt-1 text-sm text-titanium">
          Odometer readings you record. The latest confirmed value is used for maintenance tracking.
        </p>
        <div className="mt-3 flex flex-col gap-4 rounded-card border border-line bg-white p-6">
          <p className="kicker">Scan the dashboard</p>
          <OdometerScanCard vehicleId={vehicle.id} />
          <details className="border-t border-line pt-4">
            <summary className="cursor-pointer text-sm font-medium text-ink">Or enter the reading manually</summary>
            <div className="mt-4">
              <AddReadingForm vehicleId={vehicle.id} />
            </div>
          </details>
        </div>
        {!readings && <div className="mt-3"><ErrorState message="Could not load odometer history." /></div>}
        {readings && readings.length === 0 && (
          <div className="mt-3"><EmptyState message="No readings yet. Record your current odometer value to enable maintenance tracking." /></div>
        )}
        {readings && readings.length > 0 && (
          <table className="mt-3 w-full text-sm">
            <caption className="sr-only">Odometer readings, newest first</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-titanium">
                <th scope="col" className="py-2 pr-3 font-medium">Date</th>
                <th scope="col" className="py-2 pr-3 font-medium">Km</th>
                <th scope="col" className="py-2 pr-3 font-medium">Source</th>
                <th scope="col" className="py-2 font-medium">Note</th>
              </tr>
            </thead>
            <tbody>
              {readings.map((r) => (
                <tr key={r.id} className="border-b border-line/60">
                  <td className="py-2 pr-3">{r.observedAt}</td>
                  <td className="tabular py-2 pr-3">{r.km.toLocaleString("en-MY")}</td>
                  <td className="py-2 pr-3 text-titanium">{r.source}</td>
                  <td className="py-2 text-titanium">
                    {r.note ?? "—"}
                    {r.note && r.km < (readings[readings.indexOf(r) + 1]?.km ?? r.km) && (
                      <span className="ml-2 text-warning">correction</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section aria-labelledby="maintenance-heading">
        <h2 id="maintenance-heading" className="text-base font-semibold text-ink">
          Maintenance due
        </h2>
        <p className="mt-1 text-sm text-titanium">
          Based on sourced interval rules for {vehicle.make} {vehicle.model} and your recorded history. Whichever of distance or time comes first applies.
        </p>
        {!reminders && <div className="mt-3"><ErrorState message="Could not compute maintenance reminders." /></div>}
        {reminders && reminders.length === 0 && (
          <div className="mt-3">
            <EmptyState message={`No verified maintenance rules are loaded for ${vehicle.make} ${vehicle.model} yet. Due tracking will appear once sourced rules are imported.`} />
          </div>
        )}
        {reminders && reminders.length > 0 && (
          <ul className="mt-3 flex flex-col gap-3">
            {reminders.map((r) => (
              <ReminderCard key={r.ruleId ?? r.categoryCode} reminder={r} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="history-heading">
        <h2 id="history-heading" className="text-base font-semibold text-ink">
          Service history
        </h2>
        <div className="mt-3 rounded-card border border-line bg-white p-6">
          <AddServiceForm vehicleId={vehicle.id} />
        </div>
        {!services && <div className="mt-3"><ErrorState message="Could not load service history." /></div>}
        {services && services.length === 0 && (
          <div className="mt-3"><EmptyState message="No service records yet. You can record past services manually below." /></div>
        )}
        {services && services.length > 0 && (
          <ul className="mt-3 flex flex-col gap-2">
            {services.map((s) => (
              <li key={s.id} className="rounded-card border border-line bg-white p-4 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium text-ink">
                    <CategoryLabel code={s.categoryCode} />
                    <span className="ml-2 text-xs font-normal text-titanium">{s.provenance === "document_supported" ? "document-supported" : "self-reported"}</span>
                  </span>
                  <span className="tabular text-titanium">{s.serviceDate}</span>
                </div>
                <p className="mt-1 text-ink">{s.description}</p>
                <p className="tabular mt-1 text-xs text-titanium">
                  {s.odometerKm !== null && `${s.odometerKm.toLocaleString("en-MY")} km · `}
                  cost <Money sen={s.costSen} />
                  {s.partBrand && ` · ${s.partBrand}`}
                  {s.partNumber && ` (${s.partNumber})`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-xs text-titanium">
        <Link href="/app/garage" className="underline">← Back to Garage</Link>
      </p>
    </div>
  );
}
