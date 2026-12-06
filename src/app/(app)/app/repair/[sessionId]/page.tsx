import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { getSession } from "@/features/repair/services/sessions";
import { getLatestSnapshot } from "@/features/repair/services/sessions";
import { EmptyState } from "@/components/shared/states";

const STEPS: Array<{ status: string; label: string }> = [
  { status: "quoted", label: "Quotation confirmed" },
  { status: "approved", label: "Items accepted by you" },
  { status: "in_progress", label: "Work in progress" },
  { status: "work_completed", label: "Work completed" },
  { status: "reconciled", label: "Invoice reconciled" },
  { status: "closed", label: "Closed" },
];

export default async function SessionDetailPage({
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
  const currentStepIndex = STEPS.findIndex((s) => s.status === session.status);

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="text-xs uppercase tracking-wide text-titanium">Repair session</p>
        <h1 className="text-xl font-semibold text-ink">{session.title}</h1>
        {session.workshopLabel && <p className="mt-1 text-sm text-titanium">{session.workshopLabel}</p>}
      </header>

      <section aria-labelledby="timeline-heading">
        <h2 id="timeline-heading" className="text-base font-semibold text-ink">Progress</h2>
        <ol className="mt-3 flex flex-col gap-2 text-sm">
          {STEPS.map((step, i) => {
            const reached = session.status !== "draft" && session.status !== "cancelled" && currentStepIndex >= i;
            return (
              <li key={step.status} className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${
                    reached ? "bg-success text-white" : "bg-offwhite text-titanium ring-1 ring-line"
                  }`}
                >
                  {reached ? "✓" : i + 1}
                </span>
                <span className={reached ? "text-ink" : "text-titanium"}>{step.label}</span>
              </li>
            );
          })}
        </ol>
        {session.status === "cancelled" && (
          <p className="mt-3 text-sm text-warning">This session was cancelled. {session.closeReason}</p>
        )}
      </section>

      <section aria-labelledby="acceptance-heading">
        <h2 id="acceptance-heading" className="text-base font-semibold text-ink">Accepted items</h2>
        {!snapshot && (
          <div className="mt-2">
            <EmptyState message="Nothing accepted yet. Confirm a quotation in Verify, then accept the items you approve here." />
          </div>
        )}
        {snapshot && (
          <div className="mt-2 rounded-card border border-line bg-white p-4 text-sm">
            <p className="tabular text-ink">
              Accepted total <span className="font-medium">RM{(snapshot.acceptedTotalSen / 100).toFixed(2)}</span>
              {" "}(adjustment RM{(snapshot.adjustmentSen / 100).toFixed(2)})
            </p>
            <p className="mt-1 text-xs text-titanium">
              Recorded {new Date(snapshot.acceptedAt).toLocaleString("en-MY")} · immutable snapshot · quote v.
              referenced
            </p>
            <ul className="mt-3 flex flex-col gap-1">
              {(snapshot.lines as Array<{ lineId: string; label: string; quantity: number; lineTotalSen: number }>).map((l) => (
                <li key={l.lineId} className="tabular flex justify-between gap-3 text-ink">
                  <span>{l.label} ×{l.quantity}</span>
                  <span>RM{(l.lineTotalSen / 100).toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <p className="text-xs text-titanium">
        Invoice comparison lives in <Link href={`/app/protect/${sessionId}`} className="underline">Protect</Link> once work is completed.{" "}
        <Link href="/app/repair" className="underline">← All sessions</Link>
      </p>
    </div>
  );
}
