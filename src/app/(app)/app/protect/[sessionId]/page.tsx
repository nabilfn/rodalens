import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { getSession, getLatestSnapshot } from "@/features/repair/services/sessions";
import { EmptyState } from "@/components/shared/states";
import { InvoiceForm } from "@/features/protect/components/invoice-flow";

export default async function ProtectSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  await requireAuthenticatedUser();

  let session: Awaited<ReturnType<typeof getSession>>;
  try {
    session = await getSession(sessionId);
  } catch (error) {
    const status = error instanceof ApiError ? error.code : "INTERNAL_ERROR";
    return (
      <EmptyState
        message={
          status === "NOT_FOUND"
            ? "Repair session not found."
            : "Could not load this session. Please try again later."
        }
      />
    );
  }

  const snapshot = await getLatestSnapshot(sessionId).catch(() => null);
  const canReconcile = ["in_progress", "work_completed", "reconciled", "closed"].includes(session.status);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-xs uppercase tracking-wide text-titanium">Protect</p>
        <h1 className="text-xl font-semibold text-ink">{session.title}</h1>
        <p className="mt-1 text-sm text-titanium">
          Compare the final invoice with what you accepted. Differences are flagged for your review — never treated as proof of wrongdoing.
        </p>
      </header>

      {!snapshot && (
        <EmptyState message="Nothing has been accepted yet. Accept quotation items in the Repair session first — Protect compares against your immutable accepted snapshot." />
      )}

      {snapshot && canReconcile && (
        <section aria-labelledby="invoice-heading" className="rounded-card border border-line bg-white p-6">
          <h2 id="invoice-heading" className="text-base font-semibold text-ink">Final invoice</h2>
          <p className="mt-1 text-sm text-titanium">
            Enter the invoice lines exactly as printed. Document upload with AI extraction appears here once a provider is configured.
          </p>
          <div className="mt-4">
            <InvoiceForm sessionId={session.id} />
          </div>
        </section>
      )}

      {snapshot && !canReconcile && (
        <EmptyState message={`This session is still "${session.status}". Invoices can be compared once work has started and the final invoice exists.`} />
      )}

      <p className="text-xs text-titanium">
        <Link href={`/app/repair/${session.id}`} className="underline">← Back to session</Link>
      </p>
    </div>
  );
}
