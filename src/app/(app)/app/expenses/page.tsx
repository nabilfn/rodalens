import { getExpenses, type ExpenseFilters } from "@/features/garage/services/expenses";
import { PageHeader, Metric, Card, SectionHeading, EmptyState } from "@/components/shared/ui";
import { connection } from "next/server";
import Link from "next/link";
import { formatRm } from "@/lib/validation/schemas";
import { CATEGORY_LABELS } from "@/features/garage/components/service-form";


export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ vehicleId?: string; period?: string }>;
}) {
  await connection(); // per-request data (dates, session-scoped queries)
  const params = await searchParams;
  const period = params.period ?? "all";
  const now = new Date();
  let from: string | undefined;
  let to: string | undefined;
  if (period === "month") {
    from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
    to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  } else if (period === "year") {
    from = `${now.getUTCFullYear()}-01-01`;
    to = `${now.getUTCFullYear()}-12-31`;
  }
  const filters: ExpenseFilters = { vehicleId: params.vehicleId, from, to };
  const summary = await getExpenses(filters);

  const periodOptions = [
    { key: "all", label: "All time" },
    { key: "month", label: "This month" },
    { key: "year", label: "This year" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        kicker="Ownership"
        title="Expenses"
        subtitle="Recorded vehicle spending from confirmed services and your own history. Quotations are never counted as spend."
      />

      <div className="flex flex-wrap gap-2">
        {periodOptions.map((p) => (
          <Link
            key={p.key}
            href={`/app/expenses?period=${p.key}${params.vehicleId ? `&vehicleId=${params.vehicleId}` : ""}`}
            className={`rounded-chip px-3 py-1.5 text-sm ring-1 ${
              period === p.key ? "bg-obsidian font-medium text-white ring-obsidian" : "bg-white text-ink ring-line"
            }`}
          >
            {p.label}
          </Link>
        ))}
      </div>

      {summary.records.length === 0 ? (
        <EmptyState
          title="No recorded expenses in this period"
          message="Spending appears when a repair is completed (its service records carry the cost) or when you record a historical service with a cost."
          action={<Link href="/app/garage" className="text-sm text-ink underline">Go to Garage →</Link>}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Total recorded" value={formatRm(summary.totalSen)} sub={`${summary.records.length} record${summary.records.length === 1 ? "" : "s"}`} />
            <Metric
              label="Cost per km"
              value={summary.costPerKm !== null ? `RM${summary.costPerKm.toFixed(2)}` : "—"}
              sub={summary.costPerKm !== null ? "Confirmed mileage span" : "Needs two confirmed readings in the period"}
            />
            <Metric label="Missing cost" value={String(summary.recordsWithoutCost)} sub="Records without a price (coverage gap)" />
            <Metric
              label="Coverage"
              value={summary.coverage.from ? `${summary.coverage.from} → ${summary.coverage.to}` : "—"}
              sub="Recorded date range"
            />
          </div>

          <section className="flex flex-col gap-3">
            <SectionHeading title="By category" />
            {summary.byCategory.length === 0 ? (
              <Card><p className="text-sm text-ink-soft">All records in this period have no cost recorded yet.</p></Card>
            ) : (
              <Card>
                <table className="w-full text-sm">
                  <caption className="sr-only">Spending by category</caption>
                  <thead>
                    <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft">
                      <th scope="col" className="py-2 font-medium">Category</th>
                      <th scope="col" className="py-2 font-medium">Records</th>
                      <th scope="col" className="py-2 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.byCategory.map((c) => (
                      <tr key={c.categoryCode} className="border-b border-line-soft last:border-0">
                        <td className="py-2">{CATEGORY_LABELS[c.categoryCode] ?? c.categoryCode}</td>
                        <td className="tabular py-2 text-ink-soft">{c.count}</td>
                        <td className="tabular py-2 text-right font-medium">{formatRm(c.totalSen)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <SectionHeading title="Monthly trend" />
            <Card>
              <table className="w-full text-sm">
                <caption className="sr-only">Monthly spending</caption>
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft">
                    <th scope="col" className="py-2 font-medium">Month</th>
                    <th scope="col" className="py-2 font-medium">Records</th>
                    <th scope="col" className="py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.byMonth.map((m) => (
                    <tr key={m.month} className="border-b border-line-soft last:border-0">
                      <td className="py-2">{m.month}</td>
                      <td className="tabular py-2 text-ink-soft">{m.count}</td>
                      <td className="tabular py-2 text-right font-medium">{formatRm(m.totalSen)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </section>

          <section className="flex flex-col gap-3">
            <SectionHeading title="All records" />
            <div className="flex flex-col gap-2">
              {summary.records.map((r) => (
                <Card key={r.id} className="!p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-ink">{r.description}</p>
                      <p className="mt-0.5 text-xs text-ink-soft">
                        {r.serviceDate} · {CATEGORY_LABELS[r.categoryCode] ?? r.categoryCode}
                        {!params.vehicleId && ` · ${r.vehicleLabel}`}
                        {" · "}
                        {r.provenance === "document_supported" ? "document-supported" : "self-reported"}
                      </p>
                    </div>
                    <span className="tabular text-sm font-medium">{r.costSen !== null ? formatRm(r.costSen) : "—"}</span>
                  </div>
                </Card>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
