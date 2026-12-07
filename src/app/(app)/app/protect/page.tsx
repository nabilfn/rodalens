import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { listSessions } from "@/features/repair/services/sessions";
import { EmptyState, ErrorState, PageHeader, Card } from "@/components/shared/ui";

export default async function ProtectPage() {
  await requireAuthenticatedUser();
  let sessions: Awaited<ReturnType<typeof listSessions>> = [];
  let loadError: string | null = null;
  try {
    sessions = await listSessions();
  } catch {
    loadError = "Could not load your repair sessions.";
  }
  const comparable = sessions.filter((s) => ["in_progress", "work_completed", "reconciled", "closed"].includes(s.status));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        kicker="Vehicle care · invoice step"
        title="Protect"
        subtitle="Compare final invoices against what you accepted. Differences are flagged for your review — never treated as proof of wrongdoing."
      />
      {loadError && <ErrorState message={loadError} />}
      {!loadError && comparable.length === 0 && (
        <EmptyState
          title="Nothing to compare yet"
          message="Accept quotation items in a repair session first. Once work starts, the final invoice comparison appears here and inside the session."
        />
      )}
      <ul className="flex flex-col gap-2">
        {comparable.map((s) => (
          <li key={s.id}>
            <Link href={`/app/protect/${s.id}`} className="flex min-h-12 items-center justify-between rounded-card border border-line bg-white px-4 py-3 text-sm hover:border-obsidian">
              <span className="font-medium text-ink">{s.title}</span>
              <span className="rounded-chip bg-canvas px-2 py-0.5 text-xs text-ink-soft ring-1 ring-line">{s.status}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
