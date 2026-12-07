import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { getSession, getLatestSnapshot } from "@/features/repair/services/sessions";
import { EmptyState, PageHeader, Card, StatusChip, btnSecondary, SectionHeading } from "@/components/shared/ui";
import { formatRm } from "@/lib/validation/schemas";

const STEPS = [
  { status: "draft", label: "Session created" },
  { status: "quoted", label: "Quotation confirmed" },
  { status: "approved", label: "Items accepted by you" },
  { status: "in_progress", label: "Work in progress" },
  { status: "work_completed", label: "Work completed" },
  { status: "reconciled", label: "Invoice reconciled" },
  { status: "closed", label: "Closed" },
];

const NEXT_ACTION: Record<string, { label: string; href: string; hint: string }> = {
  draft: { label: "Enter a quotation", href: "/app/verify", hint: "Confirm a quotation to move this session forward." },
  quoted: { label: "Review & accept items", href: "#acceptance", hint: "Accept the items you approve — an immutable snapshot is created." },
  approved: { label: "Await work", href: "#", hint: "When the workshop starts, move the status to In progress." },
  in_progress: { label: "Await completion", href: "#", hint: "When work is done, mark Work completed." },
  work_completed: { label: "Compare the final invoice", href: "#invoice", hint: "Enter the invoice and review differences against what you accepted." },
  reconciled: { label: "Close the repair", href: "#invoice", hint: "Confirm performed services to update your history." },
  closed: { label: "View history", href: "/app/passport", hint: "Completed services are in your vehicle history." },
  cancelled: { label: "Back to repairs", href: "/app/repair", hint: "" },
};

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
        title={status === "NOT_FOUND" ? "Repair session not found" : "Could not load this session"}
        message={status === "NOT_FOUND" ? "It may belong to another account." : "Please try again later."}
      />
    );
  }

  const snapshot = await getLatestSnapshot(sessionId).catch(() => null);
  const currentStep = STEPS.findIndex((s) => s.status === session.status);
  const next = NEXT_ACTION[session.status];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        kicker="Repair session"
        title={session.title}
        subtitle={session.workshopLabel ?? undefined}
        backHref="/app/repair"
        backLabel="All sessions"
        actions={<StatusChip
          tone={session.status === "closed" ? "success" : session.status === "cancelled" ? "danger" : "info"}
          icon={session.status === "closed" ? "✓" : "○"}
          label={session.status}
        />}
      />

      {/* Progress timeline */}
      <Card>
        <ol className="grid gap-3 sm:grid-cols-7">
          {STEPS.map((step, i) => {
            const reached = session.status !== "draft" && session.status !== "cancelled" && currentStep >= i;
            return (
              <li key={step.status} className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1">
                <span
                  aria-hidden="true"
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                    reached ? "bg-success text-white" : "bg-canvas text-ink-soft ring-1 ring-line"
                  }`}
                >
                  {reached ? "✓" : i + 1}
                </span>
                <span className={`text-xs leading-tight ${reached ? "font-medium text-ink" : "text-ink-soft"}`}>
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      </Card>

      {/* Next action */}
      {session.status !== "closed" && session.status !== "cancelled" && next && (
        <Card className="border-obsidian">
          <p className="kicker">Next step</p>
          <p className="mt-1 text-sm font-medium text-ink">{next.label}</p>
          <p className="mt-0.5 text-sm text-ink-soft">{next.hint}</p>
          <div className="mt-3">
            {next.href.startsWith("#") ? (
              <a href={next.href} className={btnSecondary}>{next.label}</a>
            ) : (
              <Link href={next.href} className={btnSecondary}>{next.label}</Link>
            )}
          </div>
        </Card>
      )}

      {session.status === "cancelled" && (
        <Card><p className="text-sm text-warning">This session was cancelled. {session.closeReason}</p></Card>
      )}

      {/* Accepted snapshot */}
      <section aria-labelledby="acceptance-heading" className="flex flex-col gap-3" id="acceptance">
        <SectionHeading title="Accepted items" />
        {!snapshot ? (
          <EmptyState
            title="Nothing accepted yet"
            message="Confirm a quotation in Verify, then accept the items you approve here. Acceptance is owner-recorded — it is not a workshop confirmation."
          />
        ) : (
          <Card>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm text-ink">
                Accepted total <span className="tabular font-semibold">{formatRm(snapshot.acceptedTotalSen)}</span>
                <span className="text-ink-soft"> (adjustment {formatRm(snapshot.adjustmentSen)})</span>
              </p>
              <p className="text-xs text-ink-soft">
                Immutable snapshot · recorded {new Date(snapshot.acceptedAt).toLocaleDateString("en-MY")}
              </p>
            </div>
            <ul className="mt-3 flex flex-col divide-y divide-line-soft">
              {(snapshot.lines as Array<{ lineId: string; label: string; quantity: number; lineTotalSen: number }>).map((l) => (
                <li key={l.lineId} className="tabular flex justify-between gap-3 py-2 text-sm">
                  <span className="text-ink">{l.label} ×{l.quantity}</span>
                  <span className="font-medium">{formatRm(l.lineTotalSen)}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      {/* Invoice / reconciliation step (Protect integrated) */}
      {snapshot && ["in_progress", "work_completed", "reconciled", "closed"].includes(session.status) && (
        <section aria-labelledby="invoice-heading" className="flex flex-col gap-3" id="invoice">
          <SectionHeading title="Final invoice & comparison" />
          <Card>
            <p className="text-sm text-ink">
              Enter the final invoice and compare it against your accepted snapshot — matched, changed, added, removed
              and ambiguous items, with signed sen-exact deltas.
            </p>
            <div className="mt-3">
              <Link href={`/app/protect/${session.id}`} className={btnSecondary}>
                {session.status === "closed" ? "View comparison" : "Enter final invoice"}
              </Link>
            </div>
          </Card>
        </section>
      )}
    </div>
  );
}
