"use client";

import { useState } from "react";
import { useApi, Field, inputClass, FormError } from "@/components/shared/forms";
import { Card, btnLime, StatusChip } from "@/components/shared/ui";
import { formatRm } from "@/lib/validation/schemas";
import type { ComparisonResult } from "@/features/verify/services/compare";

export function CompareClient({
  vehicles,
  activeVehicleId,
  confirmedQuotes,
}: {
  vehicles: Array<{ id: string; make: string; model: string; variant: string | null; year: number }>;
  activeVehicleId: string;
  confirmedQuotes: Array<{ id: string; label: string; totalSen: number }>;
}) {
  const { pending, error, call } = useApi();
  const [purpose, setPurpose] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set(confirmedQuotes.slice(0, 2).map((q) => q.id)));
  const [result, setResult] = useState<ComparisonResult | null>(null);

  async function compare(e: React.FormEvent) {
    e.preventDefault();
    const data = await call("/api/v1/compare", {
      method: "POST",
      body: JSON.stringify({ vehicleId: activeVehicleId, purpose, quoteIds: [...selected] }),
    });
    if (data) setResult(data as ComparisonResult);
  }

  if (result) {
    const maxLen = Math.max(...result.quotes.map((q) => q.lines.length));
    return (
      <div className="flex flex-col gap-6">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="kicker">Comparison · {result.purpose}</p>
              <p className="mt-1 text-sm text-ink-soft">
                {result.quotes.length} quotations · deterministic item matching · totals in exact sen
              </p>
            </div>
            <button type="button" onClick={() => setResult(null)} className="text-sm text-ink underline">
              New comparison
            </button>
          </div>
        </Card>

        {result.scopeWarning && (
          <p role="note" className="rounded-card bg-warning-soft p-3 text-sm text-warning">{result.scopeWarning}</p>
        )}

        {/* Totals row */}
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${result.quotes.length}, minmax(0, 1fr))` }}>
          {result.quotes.map((q) => (
            <Card key={q.quoteId} className={q.quoteId === result.cheapestQuoteId ? "!border-obsidian" : ""}>
              <p className="text-sm font-medium text-ink">{q.workshopLabel ?? "Unnamed workshop"}</p>
              <p className="tabular mt-1 text-xl font-semibold">{formatRm(q.quotedTotalSen)}</p>
              <p className="tabular mt-0.5 text-xs text-ink-soft">
                {result.totalDeltaSen[q.quoteId] === 0
                  ? "Lowest quoted total"
                  : `+${formatRm(result.totalDeltaSen[q.quoteId])} vs lowest`}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                {q.adjustmentSen !== 0 && `Adjustment ${formatRm(q.adjustmentSen)} · `}v{q.version}
              </p>
            </Card>
          ))}
        </div>
        <p className="text-xs text-ink-soft">
          The lowest quoted total is highlighted as a fact, not a recommendation. Scopes, brands and warranties matter — review the item rows.
        </p>

        {/* Item comparison table */}
        <Card className="overflow-x-auto">
          <table className="w-full min-w-160 text-sm">
            <caption className="sr-only">Item-by-item comparison</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-soft">
                <th scope="col" className="py-2 pr-3 font-medium">Item</th>
                {result.quotes.map((q) => (
                  <th scope="col" key={q.quoteId} className="py-2 px-3 text-right font-medium">{q.workshopLabel ?? "Quote"}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.matches.map((m) => (
                <tr key={m.key} className="border-b border-line-soft">
                  <td className="py-2 pr-3">
                    {m.displayName}
                    {m.ambiguity === "ambiguous" && (
                      <span className="ml-2"><StatusChip tone="warning" icon="?" label="Review" /></span>
                    )}
                  </td>
                  {result.quotes.map((q) => {
                    const line = m.perQuote[q.quoteId];
                    return (
                      <td key={q.quoteId} className="tabular py-2 px-3 text-right">
                        {line ? formatRm(line.lineTotalSen) : <span className="text-ink-soft">not included</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {Object.values(result.unmatched).some((arr) => arr.length > 0) &&
                Object.entries(result.unmatched).flatMap(([quoteId, lines]) =>
                  lines.map((l, i) => (
                    <tr key={`u-${quoteId}-${i}`} className="border-b border-line-soft bg-canvas/50">
                      <td className="py-2 pr-3 text-ink-soft">{l.label} <span className="text-xs">(only in one quote)</span></td>
                      {result.quotes.map((q) => (
                        <td key={q.quoteId} className="tabular py-2 px-3 text-right">
                          {q.quoteId === quoteId ? formatRm(l.lineTotalSen) : ""}
                        </td>
                      ))}
                    </tr>
                  )),
                )}
            </tbody>
          </table>
        </Card>

        <p className="text-xs text-ink-soft">
          To accept one of these quotations, open its repair session in <a href="/app/repair" className="underline">Active repairs</a> — comparison never accepts anything.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={compare} className="flex flex-col gap-4 lg:max-w-3xl">
      <Field label="What is this repair for?" hint="e.g. 60,000 km major service">
        <input className={inputClass} required maxLength={120} value={purpose} onChange={(e) => setPurpose(e.target.value)} />
      </Field>
      <fieldset>
        <legend className="text-sm font-medium text-ink">Quotations to compare (2–{Math.min(4, confirmedQuotes.length)})</legend>
        <ul className="mt-2 flex flex-col gap-2">
          {confirmedQuotes.map((q) => (
            <li key={q.id}>
              <label className={`flex min-h-12 items-center gap-3 rounded-control border p-3 text-sm ${selected.has(q.id) ? "border-obsidian" : "border-line"}`}>
                <input
                  type="checkbox"
                  className="h-4 w-4"
                  checked={selected.has(q.id)}
                  onChange={(e) => {
                    const next = new Set(selected);
                    if (e.target.checked) next.add(q.id);
                    else next.delete(q.id);
                    setSelected(next);
                  }}
                />
                <span className="flex-1">{q.label}</span>
                <span className="tabular text-ink-soft">{formatRm(q.totalSen)}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <FormError message={error} />
      <button type="submit" disabled={pending || selected.size < 2 || selected.size > 4} className={btnLime}>
        {pending ? "Comparing…" : "Compare quotations"}
      </button>
    </form>
  );
}
