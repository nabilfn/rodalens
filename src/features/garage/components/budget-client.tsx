"use client";

import { useState } from "react";
import Link from "next/link";
import { Field, inputClass } from "@/components/shared/forms";
import { formatRm } from "@/lib/validation/schemas";

export function BudgetClient({
  horizon,
  vehicleId,
  currentTarget,
  pricedSubtotalSen,
}: {
  horizon: number;
  vehicleId: string;
  currentTarget: number | null;
  pricedSubtotalSen: number;
}) {
  const [contribution, setContribution] = useState(currentTarget !== null ? (currentTarget / 100).toFixed(2) : "");
  const monthly = Number(contribution);
  const projected = Number.isFinite(monthly) && monthly > 0 ? Math.round(monthly * horizon) : null;
  const shortfall = projected !== null ? projected - pricedSubtotalSen : null;

  return (
    <div className="flex flex-col gap-3">
      <Field
        label={`Your monthly contribution (optional)`}
        hint={`Suggested from sourced estimates: ${currentTarget !== null ? formatRm(currentTarget) + "/month" : "none (no priced items in horizon)"}. Estimates only — not a guarantee.`}
      >
        <input
          className={inputClass}
          type="number"
          min="0"
          step="0.01"
          value={contribution}
          onChange={(e) => setContribution(e.target.value)}
          placeholder="e.g. 150.00"
        />
      </Field>
      {projected !== null && (
        <p className="text-sm text-ink">
          At {formatRm(Math.round(monthly * 100))}/month for {horizon} months you would set aside{" "}
          <span className="tabular font-semibold">{formatRm(projected)}</span>
          {shortfall !== null && (
            shortfall < 0
              ? <> — <span className="text-warning font-medium">shortfall of {formatRm(-shortfall)}</span> vs the priced subtotal.</>
              : <> — <span className="text-success font-medium">surplus of {formatRm(shortfall)}</span> over the priced subtotal.</>
          )}
        </p>
      )}
      <p className="text-xs text-ink-soft">
        This is planning information only. It never creates service records or changes intervals.{" "}
        <Link href={`/app/expenses?vehicleId=${vehicleId}`} className="underline">See recorded expenses instead →</Link>
      </p>
    </div>
  );
}
