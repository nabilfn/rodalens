"use client";

import { useState } from "react";
import { SubmitButton, FormError, useApi } from "@/components/shared/forms";
import type { QuoteDto } from "@/lib/validation/contracts";

/**
 * Owner acceptance: select confirmed line items, record an explicit signed
 * adjustment, and create the immutable snapshot. The idempotency key is
 * generated per acceptance attempt so retries of the same acceptance are safe.
 */
export function AcceptQuoteForm({
  sessionId,
  quote,
  currentStatus,
  acceptedSnapshotId,
  onAccepted,
}: {
  sessionId: string;
  quote: QuoteDto;
  currentStatus: string;
  acceptedSnapshotId: string | null;
  onAccepted?: () => void;
}) {
  const { pending, error, call } = useApi();
  const [selected, setSelected] = useState<Set<string>>(new Set(quote.lines.map((l) => l.id)));
  const [adjustment, setAdjustment] = useState(String(quote.adjustmentSen / 100));

  const selectedTotal = quote.lines
    .filter((l) => selected.has(l.id))
    .reduce((acc, l) => acc + l.lineTotalSen, 0);
  const adjustmentSen = Math.round((Number(adjustment) || 0) * 100);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await call(`/api/v1/sessions/${sessionId}/accept`, {
      method: "POST",
      body: JSON.stringify({
        quoteId: quote.id,
        selectedLineIds: [...selected],
        adjustmentSen,
        expectedStatus: currentStatus === "draft" ? "quoted" : currentStatus,
        idempotencyKey: `accept-${quote.id}-${acceptedSnapshotId ?? "initial"}`,
        expectedAcceptedSnapshotId: acceptedSnapshotId,
      }),
    });
    if (!error && onAccepted) onAccepted();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className="text-sm text-titanium">
        Select the items you are approving. Acceptance is recorded in your name — it is not a
        workshop confirmation. An immutable snapshot is created and cannot be edited later.
      </p>
      <ul className="flex flex-col gap-2">
        {quote.lines.map((l) => (
          <li key={l.id} className="flex items-center gap-3 rounded-control border border-line p-3 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={selected.has(l.id)}
              onChange={(e) => {
                const next = new Set(selected);
                if (e.target.checked) next.add(l.id);
                else next.delete(l.id);
                setSelected(next);
              }}
              id={`line-${l.id}`}
            />
            <label htmlFor={`line-${l.id}`} className="flex-1">
              <span className="font-medium text-ink">{l.label}</span>
              <span className="tabular ml-2 text-titanium">
                ×{l.quantity} · RM{(l.lineTotalSen / 100).toFixed(2)}
                {l.partBrand ? ` · ${l.partBrand}` : ""}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <label className="text-sm font-medium text-ink">
        Adjustment (RM, signed)
        <input
          className="mt-1 w-full rounded-control border border-line bg-white px-3 py-2 text-base"
          type="number"
          step="0.01"
          value={adjustment}
          onChange={(e) => setAdjustment(e.target.value)}
        />
        <span className="mt-1 block text-xs font-normal text-titanium">
          Selected total RM{(selectedTotal / 100).toFixed(2)} {adjustmentSen >= 0 ? "+" : "−"} RM{Math.abs(adjustmentSen / 100).toFixed(2)} = RM{((selectedTotal + adjustmentSen) / 100).toFixed(2)}
        </span>
      </label>
      <FormError message={error} />
      <SubmitButton pending={pending} label="Record acceptance" />
    </form>
  );
}
