"use client";

import { useState } from "react";
import { Field, inputClass, SubmitButton, FormError, useApi } from "@/components/shared/forms";
import { KNOWN_CATEGORY_CODES } from "@/lib/validation/schemas";

interface DraftLine {
  key: number;
  label: string;
  categoryCode: string;
  quantity: string;
  unitSen: string; // RM input
  lineTotalSen: string; // RM input
  partBrand: string;
  labourScope: string;
}

const emptyLine = (key: number): DraftLine => ({
  key,
  label: "",
  categoryCode: "other",
  quantity: "1",
  unitSen: "",
  lineTotalSen: "",
  partBrand: "",
  labourScope: "installed",
});

function rmToSen(v: string): number | null {
  if (!v.trim()) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

/**
 * Manual quotation entry. Draft is created unconfirmed; totals are checked
 * by the server on confirm and mismatches are rejected with guidance.
 */
export function ManualQuoteForm({
  vehicleId,
  onCreated,
}: {
  vehicleId: string;
  onCreated?: (quote: { id: string; version: number }) => void;
}) {
  const { pending, error, call } = useApi();
  const [lines, setLines] = useState<DraftLine[]>([emptyLine(1), emptyLine(2)]);
  const [adjustment, setAdjustment] = useState("0");
  const nextKey = lines[lines.length - 1].key + 1;

  function updateLine(key: number, patch: Partial<DraftLine>) {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const payloadLines = lines
      .filter((l) => l.label.trim())
      .map((l) => ({
        label: l.label.trim(),
        categoryCode: l.categoryCode,
        quantity: Number(l.quantity) || 1,
        unitSen: rmToSen(l.unitSen),
        lineTotalSen: rmToSen(l.lineTotalSen) ?? 0,
        partBrand: l.partBrand || null,
        labourScope: l.labourScope,
        region: null,
        sourceLocator: null,
      }));
    if (payloadLines.length === 0) return;
    const data = await call("/api/v1/quotes", {
      method: "POST",
      body: JSON.stringify({
        vehicleId,
        source: "manual",
        adjustmentSen: rmToSen(adjustment) ? (adjustment.startsWith("-") ? -Math.abs(rmToSen(adjustment)!) : rmToSen(adjustment)) : 0,
        lines: payloadLines,
      }),
    });
    if (data && onCreated) onCreated(data as { id: string; version: number });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className="text-sm text-titanium">
        Enter each line from the workshop quotation. Amounts are in RM; sen are handled internally.
      </p>
      <ul className="flex flex-col gap-4">
        {lines.map((l, idx) => (
          <li key={l.key} className="rounded-control border border-line bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-titanium">Line {idx + 1}</span>
              {lines.length > 1 && (
                <button type="button" className="text-xs text-danger underline" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>
                  Remove
                </button>
              )}
            </div>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <Field label="Description">
                <input className={inputClass} required maxLength={200} value={l.label} onChange={(e) => updateLine(l.key, { label: e.target.value })} placeholder="e.g. Engine oil API SN 5W-30 (4L)" />
              </Field>
              <Field label="Category">
                <select className={inputClass} value={l.categoryCode} onChange={(e) => updateLine(l.key, { categoryCode: e.target.value })}>
                  {KNOWN_CATEGORY_CODES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Quantity">
                <input className={inputClass} type="number" min="0.1" step="0.1" value={l.quantity} onChange={(e) => updateLine(l.key, { quantity: e.target.value })} />
              </Field>
              <Field label="Unit price (RM, optional)">
                <input className={inputClass} type="number" min="0" step="0.01" value={l.unitSen} onChange={(e) => updateLine(l.key, { unitSen: e.target.value })} />
              </Field>
              <Field label="Line total (RM)">
                <input className={inputClass} required type="number" min="0" step="0.01" value={l.lineTotalSen} onChange={(e) => updateLine(l.key, { lineTotalSen: e.target.value })} />
              </Field>
              <Field label="Part brand (optional)">
                <input className={inputClass} maxLength={100} value={l.partBrand} onChange={(e) => updateLine(l.key, { partBrand: e.target.value })} />
              </Field>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="self-start text-sm font-medium text-ink underline" onClick={() => setLines((ls) => [...ls, emptyLine(nextKey)])}>
        + Add line
      </button>
      <Field label="Adjustment (RM)" hint="Explicit discounts or taxes as a single signed amount. Taxes/discounts must be identified; leave 0 if none.">
        <input className={inputClass} type="number" step="0.01" value={adjustment} onChange={(e) => setAdjustment(e.target.value)} />
      </Field>
      <FormError message={error} />
      <SubmitButton pending={pending} label="Save draft quote" />
    </form>
  );
}
