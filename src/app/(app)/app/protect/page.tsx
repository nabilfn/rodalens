import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { listSessions } from "@/features/repair/services/sessions";
import { EmptyState, ErrorState } from "@/components/shared/states";

export default async function ProtectPage() {
  await requireAuthenticatedUser();

  let sessions: Awaited<ReturnType<typeof listSessions>> = [];
  let loadError: string | null = null;
  try {
    sessions = await listSessions();
  } catch {
    loadError = "Could not load your repair sessions.";
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold text-ink">Protect</h1>
        <p className="mt-1 text-sm text-titanium">
          Final invoice comparison and repair completion, per session.
        </p>
      </header>

      {loadError && <ErrorState message={loadError} />}
      {!loadError && sessions.length === 0 && (
        <EmptyState message="No repair sessions yet. Start one in Repair, accept quotation items, then compare the final invoice here." />
      )}

      <ul className="flex flex-col gap-2">
        {sessions.map((s) => (
          <li key={s.id} className="rounded-card border border-line bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <Link href={`/app/protect/${s.id}`} className="text-sm font-medium text-ink hover:underline">
                {s.title}
              </Link>
              <span className="rounded-control bg-offwhite px-2 py-0.5 text-xs font-medium text-ink ring-1 ring-line">
                {s.status}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
