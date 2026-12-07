"use client";

import { useState } from "react";
import { Field, inputClass, FormError, useApi } from "@/components/shared/forms";

/**
 * Final invoice manual entry → confirm → reconcile → close. Mirrors the
 * manual quote entry; AI extraction reuses the shared document upload when
 * configured (foundation adapter is unconfigured, so manual is primary).
 */
export function InvoiceForm({
  sessionId,
  onClosed,
}: {
  sessionId: string;
  onClosed?: () => void;
}) {
  const { pending, error, call } = useApi();
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [result, setResult] = useState<{
    approvedTotalSen: number;
    invoiceTotalSen: number;
    deltaSen: number;
    reconciliationId: string;
    matches: Array<{ kind: string; snapshotLineId: string | null; invoiceLineId: string | null; snapshotLine: { label: string; lineTotalSen: number } | null; invoiceLine: { label: string; lineTotalSen: number } | null; deltaSen: number | null; reason: string }>;
    warnings: string[];
  } | null>(null);
  const [reconciled, setReconciled] = useState(false);
  const [closed, setClosed] = useState(false);
  const [serviceDate, setServiceDate] = useState("");
  const [odometerKm, setOdometerKm] = useState("");

  const [label, setLabel] = useState("");
  const [categoryCode, setCategoryCode] = useState("other");
  const [quantity, setQuantity] = useState("1");
  const [lineTotal, setLineTotal] = useState("");
  const [adjustment, setAdjustment] = useState("0");
  const [lines, setLines] = useState<Array<{ label: string; categoryCode: string; quantity: number; lineTotalSen: number }>>([]);

  function addLine() {
    if (!label.trim() || !lineTotal) return;
    setLines((ls) => [...ls, { label: label.trim(), categoryCode, quantity: Number(quantity) || 1, lineTotalSen: Math.round(Number(lineTotal) * 100) }]);
    setLabel(""); setQuantity("1"); setLineTotal("");
  }

  const total = lines.reduce((a, l) => a + l.lineTotalSen, 0) + Math.round((Number(adjustment) || 0) * 100);

  async function createAndConfirm() {
    const created = await call("/api/v1/invoices", {
      method: "POST",
      body: JSON.stringify({
        sessionId,
        adjustmentSen: Math.round((Number(adjustment) || 0) * 100),
        lines,
      }),
    });
    if (!created) return;
    const id = (created as { id: string }).id;
    setInvoiceId(id);
    const ok = await call(`/api/v1/invoices/${id}/confirm`, { method: "POST" });
    if (ok) setConfirmed(true);
  }

  async function runReconcile() {
    if (!invoiceId) return;
    const data = await call(`/api/v1/sessions/${sessionId}/reconcile`, {
      method: "POST",
      body: JSON.stringify({ invoiceId }),
    });
    if (data) setResult(data as never);
  }

  async function confirmReconciliation() {
    if (!result) return;
    const resolutions = result.matches
      .filter((m) => m.kind === "ambiguous" || m.kind === "added" || m.kind === "removed")
      .map((m) => ({
        snapshotLineId: m.kind === "added" ? null : m.snapshotLineId,
        invoiceLineId: m.kind === "removed" ? null : m.invoiceLineId,
        decision: m.kind === "ambiguous" ? "matched" : m.kind,
      }));
    // Ambiguous items are left for the dedicated review screen; here we only
    // proceed when there are none.
    if (result.matches.some((m) => m.kind === "ambiguous")) return;
    await call(`/api/v1/reconciliations/${result.reconciliationId}/confirm`, {
      method: "POST",
      body: JSON.stringify({ reconciliationId: result.reconciliationId, resolvedAmbiguities: resolutions }),
    }).then((ok) => {
      if (ok) setReconciled(true);
    });
  }

  async function close() {
    if (!result) return;
    const actualLines = result.matches
      .filter((m) => m.kind === "matched" || m.kind === "changed")
      .map((m) => ({
        invoiceLineId: m.invoiceLineId!,
        categoryCode: "other",
        description: m.invoiceLine?.label ?? "Confirmed service",
      }));
    if (actualLines.length === 0) return; // nothing confirmed performed yet
    await call(`/api/v1/sessions/${sessionId}/close`, {
      method: "POST",
      body: JSON.stringify({
        reconciliationId: result.reconciliationId,
        serviceDate: serviceDate || new Date().toISOString().slice(0, 10),
        odometerKm: odometerKm ? Number(odometerKm) : null,
        actualLines,
        idempotencyKey: `close-${sessionId}`,
      }),
    }).then((ok) => {
      if (ok) {
        setClosed(true);
        if (onClosed) onClosed();
      }
    });
  }

  if (closed) {
    return (
      <p role="status" className="text-sm text-success">
        Repair closed. Service records were written to your Garage and odometer updated (if provided). Check the vehicle page for the updated history.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="inv-lines-heading">
        <h3 id="inv-lines-heading" className="text-sm font-medium text-ink">Final invoice lines</h3>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <Field label="Description"><input className={inputClass} value={label} onChange={(e) => setLabel(e.target.value)} /></Field>
          <Field label="Category"><input className={inputClass} value={categoryCode} onChange={(e) => setCategoryCode(e.target.value)} /></Field>
          <Field label="Quantity"><input className={inputClass} type="number" min="0.1" step="0.1" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></Field>
          <Field label="Line total (RM)"><input className={inputClass} type="number" min="0" step="0.01" value={lineTotal} onChange={(e) => setLineTotal(e.target.value)} /></Field>
        </div>
        <button type="button" onClick={addLine} className="mt-2 text-sm font-medium text-ink underline">+ Add invoice line</button>
        <Field label="Adjustment (RM, signed)">
          <input className={inputClass} type="number" step="0.01" value={adjustment} onChange={(e) => setAdjustment(e.target.value)} />
        </Field>
        {lines.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {lines.map((l, i) => (
              <li key={i} className="tabular flex justify-between text-ink">
                <span>{l.label} ×{l.quantity}</span><span>RM{(l.lineTotalSen / 100).toFixed(2)}</span>
              </li>
            ))}
            <li className="tabular flex justify-between border-t border-line pt-1 font-medium text-ink">
              <span>Total incl. adjustment</span><span>RM{(total / 100).toFixed(2)}</span>
            </li>
          </ul>
        )}
      </section>

      {!confirmed && <FormError message={error} />}
      <button
        type="button"
        onClick={createAndConfirm}
        disabled={pending || lines.length === 0}
        className="inline-flex min-h-11 items-center justify-center rounded-control bg-obsidian px-4 py-2.5 text-sm font-medium text-offwhite hover:bg-ink disabled:opacity-50"
      >
        {pending ? "Working…" : confirmed ? "Invoice confirmed ✓" : "Create and confirm invoice"}
      </button>

      {confirmed && !result && (
        <div>
          <button
            type="button"
            onClick={runReconcile}
            disabled={pending}
            className="inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-white px-4 py-2.5 text-sm font-medium text-ink hover:bg-offwhite disabled:opacity-50"
          >
            Compare with accepted quotation
          </button>
        </div>
      )}

      {result && (
        <section aria-labelledby="diff-heading" className="rounded-card border border-line bg-white p-4">
          <h3 id="diff-heading" className="text-sm font-medium text-ink">Comparison</h3>
          <p className="tabular mt-1 text-sm text-ink">
            Approved RM{(result.approvedTotalSen / 100).toFixed(2)} · Invoiced RM{(result.invoiceTotalSen / 100).toFixed(2)} ·{" "}
            <span className={result.deltaSen > 0 ? "text-warning" : result.deltaSen < 0 ? "text-success" : "text-ink"}>
              net {result.deltaSen >= 0 ? "+" : ""}RM{(result.deltaSen / 100).toFixed(2)}
            </span>
          </p>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {result.matches.map((m, i) => (
              <li key={i} className="rounded-control border border-line/60 p-3">
                <span className="rounded-control bg-offwhite px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-titanium">{m.kind}</span>
                <span className="ml-2 text-ink">
                  {m.snapshotLine?.label ?? m.invoiceLine?.label}
                  {m.deltaSen !== null && m.deltaSen !== 0 && (
                    <span className="tabular text-titanium"> ({m.deltaSen >= 0 ? "+" : ""}RM{(m.deltaSen / 100).toFixed(2)})</span>
                  )}
                </span>
                <p className="mt-1 text-xs text-titanium">{m.reason}</p>
              </li>
            ))}
          </ul>
          {result.warnings.length > 0 && (
            <ul role="note" className="mt-3 flex flex-col gap-1 text-xs text-warning">
              {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          )}
          {result.matches.some((m) => m.kind === "ambiguous") ? (
            <p className="mt-3 text-sm text-warning">
              Ambiguous items need explicit review before confirmation. Use the session review flow to resolve each one.
            </p>
          ) : (
            <button type="button" onClick={confirmReconciliation} disabled={pending || reconciled} className="mt-3 inline-flex min-h-11 items-center rounded-control border border-line bg-white px-4 py-2.5 text-sm font-medium text-ink hover:bg-offwhite disabled:opacity-50">
              {reconciled ? "Reconciliation confirmed ✓" : "Confirm reconciliation"}
            </button>
          )}
        </section>
      )}

      {reconciled && (
        <section aria-labelledby="close-heading" className="rounded-card border border-line bg-white p-4">
          <h3 id="close-heading" className="text-sm font-medium text-ink">Complete the repair</h3>
          <p className="mt-1 text-xs text-titanium">Confirms the services actually performed and updates your Garage once. Retrying cannot duplicate records.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Service date"><input className={inputClass} type="date" value={serviceDate} onChange={(e) => setServiceDate(e.target.value)} /></Field>
            <Field label="Final odometer (km, optional)"><input className={inputClass} type="number" min="0" value={odometerKm} onChange={(e) => setOdometerKm(e.target.value)} /></Field>
          </div>
          <FormError message={error} />
          <button type="button" onClick={close} disabled={pending} className="mt-3 inline-flex min-h-11 items-center rounded-control bg-obsidian px-4 py-2.5 text-sm font-medium text-offwhite hover:bg-ink disabled:opacity-50">
            {pending ? "Closing…" : "Close repair and update Garage"}
          </button>
        </section>
      )}
    </div>
  );
}
