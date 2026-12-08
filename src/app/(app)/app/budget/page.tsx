import { cookies } from "next/headers";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, Card, EmptyState, Metric, SectionHeading, StatusChip } from "@/components/shared/ui";
import { getBudgetPlan, BUDGET_HORIZONS, type BudgetHorizon } from "@/features/garage/services/budget";
import { BudgetClient } from "@/features/garage/components/budget-client";
import { formatRm } from "@/lib/validation/schemas";

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ horizon?: string; contribution?: string }>;
}) {
  await connection(); // per-request data (dates, session-scoped queries)
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();
  const cookieStore = await cookies();
  const requested = cookieStore.get("rl_vehicle")?.value ?? null;

  const { data: vehicles } = await supabase
    .from("vehicles")
    .select("id, make, model, variant, year")
    .is("archived_at", null)
    .order("created_at", { ascending: true });
  const list = (vehicles ?? []) as Array<{ id: string; make: string; model: string; variant: string | null; year: number }>;
  const active = list.find((v) => v.id === requested) ?? list[0] ?? null;

  if (!active) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader kicker="Ownership" title="Maintenance budget" />
        <EmptyState title="No vehicles yet" message="Add a vehicle to plan its maintenance budget." />
      </div>
    );
  }

  const horizon: BudgetHorizon = BUDGET_HORIZONS.includes(Number(params.horizon) as BudgetHorizon)
    ? (Number(params.horizon) as BudgetHorizon)
    : 6;
  const contribution = params.contribution ? Math.round(Number(params.contribution) * 100) : null;
  const plan = await getBudgetPlan(active.id, horizon, Number.isFinite(contribution) ? contribution : null);

  const horizonCandidates = plan.candidates.filter(
    (c) => c.status === "estimated" && c.dueDate && c.dueDate <= new Date(Date.now() + horizon * 30.44 * 86400000).toISOString().slice(0, 10),
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        kicker="Ownership"
        title="Maintenance budget"
        subtitle={`Planning view for ${active.make} ${active.model} — informational only. Estimates come from sourced rules and curated references; they are not guarantees.`}
      />

      <div className="flex flex-wrap gap-2">
        {BUDGET_HORIZONS.map((h) => (
          <a
            key={h}
            href={`/app/budget?horizon=${h}`}
            className={`rounded-chip px-3 py-1.5 text-sm ring-1 ${
              horizon === h ? "bg-obsidian font-medium text-white ring-obsidian" : "bg-white text-ink ring-line"
            }`}
          >
            {h} months
          </a>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label={`Due in ${horizon} months`} value={String(horizonCandidates.length)} sub="Scheduled items (estimates)" />
        <Metric label="Priced subtotal" value={formatRm(plan.pricedSubtotalSen)} sub="Sum of priced candidates" />
        <Metric
          label="Monthly target"
          value={plan.monthlyTargetSen !== null ? formatRm(plan.monthlyTargetSen) : "—"}
          sub={plan.monthlyTargetSen !== null ? "Suggested savings / month" : "No priced items in horizon"}
        />
        <Metric label="Unpriced items" value={String(plan.unpricedCount)} sub="No reliable cost — never shown as RM0" />
      </div>

      <section className="flex flex-col gap-3">
        <SectionHeading title="Upcoming items" />
        {plan.candidates.length === 0 ? (
          <EmptyState title="No maintenance rules for this model" message="Import verified rules to enable planning." />
        ) : (
          <ul className="flex flex-col gap-2">
            {plan.candidates.map((c, i) => (
              <Card as="li" key={`${c.categoryCode}-${i}`} className="!p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-ink">{c.categoryCode.replace(/_/g, " ")}</p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {c.status === "unknown_timing"
                        ? "Timing unknown — record the last service"
                        : `Est. due ${c.dueDate}${c.dueBasis ? ` (${c.dueBasis})` : ""}${c.dueKm ? ` · ~${c.dueKm.toLocaleString("en-MY")} km` : ""}`}
                    </p>
                    {c.costNote && <p className="mt-1 text-xs text-ink-soft">{c.costNote}</p>}
                  </div>
                  <div className="text-right">
                    {c.estimatedCostSen !== null ? (
                      <>
                        <p className="tabular text-sm font-medium">{formatRm(c.estimatedCostSen)}</p>
                        <StatusChip tone={c.costSource === "published_price" ? "info" : "success"} label={c.costSource === "published_price" ? "Published price" : "Curated evidence"} />
                      </>
                    ) : (
                      <StatusChip tone="neutral" icon="?" label={c.status === "unknown_timing" ? "Timing unknown" : "Unpriced"} />
                    )}
                  </div>
                </div>
                {c.sourceTitle && <p className="mt-1 text-xs text-ink-soft">Source: {c.sourceTitle}</p>}
              </Card>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" id="contribution">
        <SectionHeading title="Savings scenario" />
        <Card>
          <BudgetClient horizon={horizon} vehicleId={active.id} currentTarget={plan.monthlyTargetSen} pricedSubtotalSen={plan.pricedSubtotalSen} />
        </Card>
      </section>

      <ul className="flex flex-col gap-1">
        {plan.assumptions.map((a, i) => (
          <li key={i} className="text-xs text-ink-soft">• {a}</li>
        ))}
      </ul>
    </div>
  );
}
