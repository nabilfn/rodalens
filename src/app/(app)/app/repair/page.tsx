import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { listSessions } from "@/features/repair/services/sessions";
import { listVehicles } from "@/features/garage/services/vehicles";
import { EmptyState, ErrorState, PageHeader, Card, btnPrimary, btnSecondary, StatusChip } from "@/components/shared/ui";
import { CreateSessionForm } from "@/features/repair/components/create-session-form";

const STATUS_META: Record<string, { tone: "neutral" | "success" | "warning" | "danger" | "info"; icon: string; label: string; step: string }> = {
  draft: { tone: "neutral", icon: "○", label: "Draft", step: "Add a quotation to begin" },
  quoted: { tone: "info", icon: "○", label: "Quoted", step: "Review evidence, then accept items" },
  approved: { tone: "success", icon: "◐", label: "Approved", step: "Work can start" },
  in_progress: { tone: "info", icon: "◐", label: "In progress", step: "Track until work is done" },
  work_completed: { tone: "warning", icon: "◐", label: "Work completed", step: "Enter the final invoice to compare" },
  reconciled: { tone: "info", icon: "●", label: "Reconciled", step: "Confirm performed services and close" },
  closed: { tone: "success", icon: "✓", label: "Closed", step: "History updated" },
  cancelled: { tone: "danger", icon: "×", label: "Cancelled", step: "" },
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

  const vehicleById = new Map(vehicles.map((v) => [v.id, `${v.make} ${v.model}`]));
  const open = sessions.filter((s) => !["closed", "cancelled"].includes(s.status));
  const past = sessions.filter((s) => ["closed", "cancelled"].includes(s.status));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        kicker="Vehicle care"
        title="Active repairs"
        subtitle="Each session tracks one repair from quotation to close. Acceptance is recorded in your name — the workshop never needs an account."
        actions={<Link href="/app/verify" className={btnPrimary}>Enter a quotation</Link>}
      />

      {loadError && <ErrorState message={loadError} />}

      {!loadError && open.length === 0 && (
        <EmptyState
          title="No active repairs"
          message="Start a session below, or enter a quotation in Verify — a draft session is created automatically."
        />
      )}

      {open.length > 0 && (
        <ul className="flex flex-col gap-3">
          {open.map((s) => {
            const meta = STATUS_META[s.status] ?? STATUS_META.draft;
            return (
              <li key={s.id}>
                <Card className="transition-colors hover:border-obsidian">
                  <Link href={`/app/repair/${s.id}`} className="block">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-base font-medium text-ink">{s.title}</p>
                        <p className="mt-0.5 text-xs text-ink-soft">
                          {vehicleById.get(s.vehicleId) ?? ""}
                          {s.workshopLabel && ` · ${s.workshopLabel}`}
                        </p>
                      </div>
                      <div className="text-right">
                        <StatusChip tone={meta.tone} icon={meta.icon} label={meta.label} />
                        <p className="mt-1 text-xs text-ink-soft">{meta.step}</p>
                      </div>
                    </div>
                  </Link>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <section aria-labelledby="new-session-heading" className="flex flex-col gap-3">
        <h2 id="new-session-heading" className="text-base font-semibold text-ink">Start a repair session</h2>
        <Card>
          <CreateSessionForm vehicles={vehicles} />
        </Card>
      </section>

      {past.length > 0 && (
        <section aria-labelledby="past-heading" className="flex flex-col gap-3">
          <h2 id="past-heading" className="text-base font-semibold text-ink">Past sessions</h2>
          <ul className="flex flex-col gap-2">
            {past.map((s) => (
              <li key={s.id}>
                <Link href={`/app/repair/${s.id}`} className="flex min-h-12 items-center justify-between rounded-card border border-line bg-white px-4 py-3 text-sm hover:border-obsidian">
                  <span className="font-medium text-ink">{s.title}</span>
                  <StatusChip tone={STATUS_META[s.status]?.tone ?? "neutral"} label={STATUS_META[s.status]?.label ?? s.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
