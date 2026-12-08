"use client";

import { useState } from "react";
import Link from "next/link";
import { useApi, Field, inputClass, FormError } from "@/components/shared/forms";
import { Card, btnPrimary } from "@/components/shared/ui";
import type { VaultItem } from "@/features/garage/services/vault";

const KIND_LABELS: Record<string, string> = {
  quote: "Quotation",
  invoice: "Invoice",
  service_receipt: "Service document",
};

export function VaultClient({
  initialItems,
  vehicles,
  activeVehicleId,
}: {
  initialItems: VaultItem[];
  vehicles: Array<{ id: string; label: string }>;
  activeVehicleId: string | null;
}) {
  const { pending, error, call } = useApi();
  const [items, setItems] = useState(initialItems);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [vehicleId, setVehicleId] = useState(activeVehicleId ?? vehicles[0]?.id ?? "");
  const [kind, setKind] = useState("service_receipt");
  const [uploaded, setUploaded] = useState(false);

  async function download(id: string) {
    const data = await call(`/api/v1/documents/${id}/download`, { method: "GET" });
    const url = (data as { url?: string } | null)?.url;
    if (url) window.open(url, "_blank", "noopener");
  }

  async function remove(id: string) {
    if (!confirm("Delete this document? If it is linked to a financial record, the file is removed but the record's history stays intact.")) return;
    const data = await call(`/api/v1/documents/${id}/delete`, { method: "POST" });
    if (data) setItems((xs) => xs.filter((x) => x.id !== id));
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    const form = new FormData();
    form.append("file", file);
    form.append("vehicleId", vehicleId);
    form.append("kind", kind);
    setPendingManual(true);
    try {
      const res = await fetch("/api/v1/documents/upload", { method: "POST", body: form });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setUploadError(body?.error?.message ?? "Upload failed.");
        return;
      }
      setUploaded(true);
      setUploadOpen(false);
      setFile(null);
      // refresh list via router
      window.location.reload();
    } finally {
      setPendingManual(false);
    }
  }

  const [pendingManual, setPendingManual] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <button type="button" className={btnPrimary + " self-start"} onClick={() => setUploadOpen((o) => !o)}>
        {uploadOpen ? "Close upload" : "Upload document"}
      </button>

      {uploadOpen && (
        <Card>
          <form onSubmit={upload} className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Vehicle">
                <select className={inputClass} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                  {vehicles.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                </select>
              </Field>
              <Field label="Kind">
                <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value)}>
                  <option value="service_receipt">Service document / receipt</option>
                  <option value="quote">Quotation</option>
                  <option value="invoice">Invoice</option>
                </select>
              </Field>
            </div>
            <Field label="File" hint="JPG/PNG/WebP/PDF, max 10 MB. Stored privately; no AI processing on upload.">
              <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className={inputClass} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </Field>
            <FormError message={error ?? uploadError} />
            <button type="submit" disabled={!file || pendingManual} className={btnPrimary}>
              {pendingManual ? "Uploading…" : "Upload"}
            </button>
          </form>
        </Card>
      )}

      {uploaded && <p role="status" className="text-sm text-success">Document uploaded.</p>}

      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <Card as="li" key={item.id} className="!p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-ink">{KIND_LABELS[item.kind] ?? item.kind}</p>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {item.filename} · {(item.byteSize / 1024).toFixed(0)} KB · {new Date(item.createdAt).toLocaleDateString("en-MY")}
                  {item.vehicleLabel && ` · ${item.vehicleLabel}`}
                  {item.sessionId && (
                    <> · <Link href={`/app/repair/${item.sessionId}`} className="underline">linked repair</Link></>
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => download(item.id)} disabled={pending} className="min-h-11 rounded-control border border-line bg-white px-3 text-sm font-medium text-ink hover:bg-canvas">
                  Download
                </button>
                <button type="button" onClick={() => remove(item.id)} disabled={pending} className="min-h-11 rounded-control border border-danger/40 bg-white px-3 text-sm font-medium text-danger hover:bg-danger-soft">
                  Delete
                </button>
              </div>
            </div>
          </Card>
        ))}
      </ul>
    </div>
  );
}
