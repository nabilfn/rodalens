import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { listSessions } from "@/features/repair/services/sessions";
import { listVehicles } from "@/features/garage/services/vehicles";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { CreateSessionForm } from "@/features/repair/components/create-session-form";

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  quoted: "Quoted",
  approved: "Approved",
  in_progress: "In progress",
  work_completed: "Work completed",
  reconciled: "Reconciled",
  closed: "Closed",
  cancelled: "Cancelled",
};

export default async function RepairPage() {
  await requireAuthenticatedUser();

  let sessions: Awaited<ReturnType<typeof listSessions>> = [];
  let vehicles: Awaited<ReturnType<typeof listVehicles>> = [];
  let loadError: string | null = null;
  try {
    [sessions, vehicles] = await Promise.all([listSessions(), listVehicles()]);
  } catch {
    loadError = "Could not load your repair sessions.";
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold text-ink">Repair</h1>
        <p className="mt-1 text-sm text-titanium">
          Track each repair from quotation to completion. Acceptance is owner-recorded; the workshop does not need an account.
        </p>
      </header>

      {loadError && <ErrorState message={loadError} />}

      <section aria-labelledby="sessions-heading">
        <h2 id="sessions-heading" className="text-base font-semibold text-ink">Your sessions</h2>
        {!loadError && sessions.length === 0 && (
          <div className="mt-2">
            <EmptyState message="No repair sessions yet. Start one below, or enter a quotation in Verify first — a draft session is created automatically." />
          </div>
        )}
        <ul className="mt-2 flex flex-col gap-2">
          {sessions.map((s) => (
            <li key={s.id} className="rounded-card border border-line bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <Link href={`/app/repair/${s.id}`} className="text-sm font-medium text-ink hover:underline">
                  {s.title}
                </Link>
                <span className="rounded-control bg-offwhite px-2 py-0.5 text-xs font-medium text-ink ring-1 ring-line">
                  {STATUS_LABELS[s.status] ?? s.status}
                </span>
              </div>
              {s.workshopLabel && <p className="mt-1 text-xs text-titanium">{s.workshopLabel}</p>}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="new-session-heading" className="rounded-card border border-line bg-white p-6">
        <h2 id="new-session-heading" className="text-base font-semibold text-ink">Start a repair session</h2>
        <div className="mt-4">
          <CreateSessionForm vehicles={vehicles} />
        </div>
      </section>
    </div>
  );
}
