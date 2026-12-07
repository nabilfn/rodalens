"use client";

import { useState } from "react";
import { Field, inputClass, FormError, useApi } from "@/components/shared/forms";
import { KNOWN_CATEGORY_CODES } from "@/lib/validation/schemas";
import type { ExtractionResult } from "@/lib/ai/adapter";

const CATEGORY_LABELS: Record<string, string> = {
  engine_oil: "Engine oil", oil_filter: "Oil filter", air_filter: "Air filter",
  cabin_filter: "Cabin filter", transmission_fluid: "Transmission fluid",
  brake_pad_front: "Brake pads (front)", brake_pad_rear: "Brake pads (rear)",
  brake_fluid: "Brake fluid", coolant: "Coolant", tyre_rotation: "Tyre rotation",
  tyre_replacement: "Tyre replacement", battery: "Battery", labour: "Labour",
  other: "Other",
};

function senToRm(sen: number | null | undefined): string {
  return sen === null || sen === undefined ? "" : (sen / 100).toFixed(2);
}

interface EditableLine {
  key: number;
  label: string;
  categoryCode: string;
  quantity: string;
  unitSen: string;
  lineTotalSen: string;
}

/**
 * Upload a quotation/invoice document, run ILMU extraction on explicit user
 * action (with consent), then review and correct the extracted items before
 * saving as a draft. Manual entry remains available at every step.
 */
export function DocumentExtractFlow({ vehicleId }: { vehicleId: string }) {
  const { pending: apiPending, error: apiError, call } = useApi();
  const [pending, setPending] = useState(false);
  const error = apiError ?? null;
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<"quote" | "invoice">("quote");
  const [consent, setConsent] = useState(false);
  const [stage, setStage] = useState<"idle" | "uploaded" | "extracted">("idle");
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [lines, setLines] = useState<EditableLine[]>([]);
  const [adjustment, setAdjustment] = useState("");
  const [totalSen, setTotalSen] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ id: string; version: number } | null>(null);
  const nextKey = lines.length + 1;

  async function uploadAndExtract(e: React.FormEvent) {
    e.preventDefault();
    setSaveError(null);
    if (!file || !consent) return;
    const form = new FormData();
    form.append("file", file);
    form.append("kind", kind);
    form.append("consent", "true");
    setPending(true);
    try {
      const res = await fetch(`/api/v1/vehicles/${vehicleId}/documents`, { method: "POST", body: form });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setSaveError(body?.error?.message ?? "Upload failed.");
        return;
      }
      setDocumentId(body.data.documentId);
      setStage("uploaded");
      const res2 = await fetch(`/api/v1/documents/${body.data.documentId}/extract?vehicleId=${vehicleId}`, { method: "POST" });
      const body2 = await res2.json().catch(() => null);
      if (!res2.ok) {
        setSaveError(
          body2?.error?.code === "SERVICE_UNAVAILABLE" || body2?.error?.message?.includes("unavailable")
            ? "Document analysis is unavailable right now. You can still enter the items manually below."
            : body2?.error?.message ?? "Extraction failed.",
        );
        return;
      }
      applyExtraction(body2.data as ExtractionResult);
    } catch {
      setSaveError("Network error during upload/analysis. Please retry or use manual entry.");
    } finally {
      setPending(false);
    }
  }

  function applyExtraction(result: ExtractionResult) {
    setWarnings(result.warnings ?? []);
    setAdjustment(result.adjustmentSen ? (result.adjustmentSen / 100).toFixed(2) : "0");
    setTotalSen(result.totalSen);
    setLines(
      result.items.map((i, idx) => ({
        key: idx + 1,
        label: i.label,
        categoryCode: "other",
        quantity: String(i.quantity),
        unitSen: senToRm(i.unitSen),
        lineTotalSen: senToRm(i.lineTotalSen) ?? "0",
      })),
    );
    setStage("extracted");
  }

  function updateLine(key: number, patch: Partial<EditableLine>) {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function rm(v: string): number | null {
    if (!v.trim()) return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
  }

  async function saveDraft() {
    setSaveError(null);
    const payloadLines = lines
      .filter((l) => l.label.trim())
      .map((l) => ({
        label: l.label.trim(),
        categoryCode: l.categoryCode,
        quantity: Number(l.quantity) || 1,
        unitSen: rm(l.unitSen),
        lineTotalSen: rm(l.lineTotalSen) ?? 0,
        partBrand: null, partNumber: null, partGrade: null,
        labourScope: null, region: null, sourceLocator: null,
      }));
    if (payloadLines.length === 0) {
      setSaveError("At least one line item is required.");
      return;
    }
    const data = await call("/api/v1/quotes", {
      method: "POST",
      body: JSON.stringify({
        vehicleId,
        documentId,
        source: "extracted",
        adjustmentSen: rm(adjustment) ?? 0,
        lines: payloadLines,
      }),
    });
    if (data) setSaved(data as { id: string; version: number });
  }

  if (saved) {
    return (
      <p role="status" className="rounded-control border border-success/30 bg-white p-4 text-sm text-success">
        Draft quotation saved (version {saved.version}). Open the Repair session to review and confirm it, then
        evaluate pricing evidence.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={uploadAndExtract} className="flex flex-col gap-4">
        <Field label="Document type">
          <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as "quote" | "invoice")}>
            <option value="quote">Quotation</option>
            <option value="invoice">Invoice</option>
          </select>
        </Field>
        <Field label="Photo or PDF (max 10 MB)" hint="JPG, PNG, WebP or PDF.">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className={inputClass}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </Field>
        <label className="flex items-start gap-2 text-sm text-ink">
          <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            I agree that this document will be uploaded to my private storage and sent to the AI provider for
            extraction. I have removed any information I do not want to share.
            <span className="block text-xs text-titanium">Required before analysis. Manual entry does not need consent.</span>
          </span>
        </label>
        <FormError message={error ?? saveError} />
        <button
          type="submit"
          disabled={pending || !file || !consent}
          className="inline-flex min-h-11 items-center justify-center rounded-control bg-obsidian px-4 py-2.5 text-sm font-medium text-offwhite hover:bg-ink disabled:opacity-50"
        >
          {pending ? "Uploading and analysing…" : "Upload and extract"}
        </button>
      </form>

      {stage === "extracted" && (
        <section aria-labelledby="review-heading" className="rounded-card border border-line bg-white p-4">
          <h3 id="review-heading" className="text-sm font-medium text-ink">
            Review extracted items
            <span className="ml-2 text-xs font-normal text-titanium">correct anything wrong before saving</span>
          </h3>
          {warnings.length > 0 && (
            <ul role="note" className="mt-2 flex flex-col gap-1 rounded-control bg-offwhite p-3 text-xs text-warning">
              {warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          )}
          <ul className="mt-3 flex flex-col gap-3">
            {lines.map((l, idx) => (
              <li key={l.key} className="grid gap-2 rounded-control border border-line/60 p-3 sm:grid-cols-2">
                <Field label={`Item ${idx + 1} description`}>
                  <input className={inputClass} value={l.label} onChange={(e) => updateLine(l.key, { label: e.target.value })} />
                </Field>
                <Field label="Category">
                  <select className={inputClass} value={l.categoryCode} onChange={(e) => updateLine(l.key, { categoryCode: e.target.value })}>
                    {KNOWN_CATEGORY_CODES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c] ?? c}</option>)}
                  </select>
                </Field>
                <Field label="Quantity">
                  <input className={inputClass} type="number" min="0.1" step="0.1" value={l.quantity} onChange={(e) => updateLine(l.key, { quantity: e.target.value })} />
                </Field>
                <Field label="Line total (RM)">
                  <input className={inputClass} type="number" min="0" step="0.01" value={l.lineTotalSen} onChange={(e) => updateLine(l.key, { lineTotalSen: e.target.value })} />
                </Field>
              </li>
            ))}
          </ul>
          <Field label="Adjustment (RM, signed)">
            <input className={inputClass} type="number" step="0.01" value={adjustment} onChange={(e) => setAdjustment(e.target.value)} />
          </Field>
          {totalSen !== null && (
            <p className="tabular text-xs text-titanium">Document total: RM{(totalSen / 100).toFixed(2)}</p>
          )}
          <FormError message={error ?? saveError} />
          <button
            type="button"
            onClick={saveDraft}
            disabled={pending}
            className="mt-3 inline-flex min-h-11 items-center rounded-control bg-obsidian px-4 py-2.5 text-sm font-medium text-offwhite hover:bg-ink disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save as draft quotation"}
          </button>
        </section>
      )}
    </div>
  );
}
