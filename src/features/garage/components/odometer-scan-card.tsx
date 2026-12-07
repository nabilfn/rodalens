"use client";

import { useState } from "react";
import { Field, inputClass, FormError, useApi } from "@/components/shared/forms";
import { btnLime, btnSecondary } from "@/components/shared/ui";

/**
 * F03 odometer scan UI: camera/file capture → consent → ILMU scan →
 * editable confirmation → save via existing odometer API (with correction
 * flow). Manual entry is always available; nothing is saved without user
 * confirmation. Scan images are not retained.
 */
export function OdometerScanCard({ vehicleId }: { vehicleId: string }) {
  const { pending: saving, error: saveError, call } = useApi();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanned, setScanned] = useState<{ km: number | null; unit: string; warnings: string[] } | null>(null);
  const [kmInput, setKmInput] = useState("");
  const [observedAt, setObservedAt] = useState(new Date().toISOString().slice(0, 10));
  const [isCorrection, setIsCorrection] = useState(false);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);

  function pickFile(f: File | null) {
    setFile(f);
    setScanned(null);
    setScanError(null);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  async function runScan() {
    if (!file || !consent) return;
    setScanning(true);
    setScanError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/v1/vehicles/${vehicleId}/odometer/scan?consent=true`, {
        method: "POST",
        body: form,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setScanError(body?.error?.message ?? "Scan failed.");
        return;
      }
      setScanned(body.data);
      if (body.data.km !== null) setKmInput(String(body.data.km));
    } catch {
      setScanError("Network error during scan. Enter the reading manually below.");
    } finally {
      setScanning(false);
    }
  }

  async function saveReading(e: React.FormEvent) {
    e.preventDefault();
    const body: Record<string, unknown> = {
      km: Number(kmInput),
      observedAt,
      source: "manual",
      isCorrection,
    };
    if (note.trim()) body.note = note.trim();
    const data = await call(`/api/v1/vehicles/${vehicleId}/odometer`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (data) setSaved(true);
  }

  if (saved) {
    return (
      <p role="status" className="rounded-card border border-success/30 bg-success-soft p-4 text-sm text-success">
        Reading saved. Confirmed mileage updated.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Field label="Dashboard photo" hint="JPG/PNG/WebP, max 10 MB. The photo is analysed in memory and not stored.">
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className={inputClass}
          onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
        />
      </Field>
      {preview && (
        <img src={preview} alt="Dashboard preview" className="max-h-40 rounded-card border border-line object-contain" />
      )}
      <label className="flex items-start gap-2 text-sm text-ink">
        <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>
          Send this photo to the ILMU AI service to read the odometer
          <span className="block text-xs font-normal text-ink-soft">Required before scanning. The image is not stored.</span>
        </span>
      </label>
      <button type="button" onClick={runScan} disabled={!file || !consent || scanning} className={btnLime}>
        {scanning ? "Scanning…" : "Scan odometer"}
      </button>
      <FormError message={scanError} />

      {scanned && scanned.km === null && (
        <p role="note" className="rounded-card bg-warning-soft p-3 text-xs text-warning">
          Could not read the odometer reliably{scanned.warnings.length > 0 && `: ${scanned.warnings[0]}`}. Retake the
          photo in even light or enter the reading manually below.
        </p>
      )}

      <form onSubmit={saveReading} className="flex flex-col gap-4 border-t border-line pt-4">
        <p className="kicker">Confirm the reading</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Odometer (km)">
            <input className={inputClass} required type="number" min={0} value={kmInput} onChange={(e) => setKmInput(e.target.value)} placeholder="e.g. 84532" />
          </Field>
          <Field label="Date observed">
            <input className={inputClass} required type="date" value={observedAt} onChange={(e) => setObservedAt(e.target.value)} />
          </Field>
        </div>
        <label className="flex items-start gap-2 text-sm text-ink">
          <input type="checkbox" className="mt-1" checked={isCorrection} onChange={(e) => setIsCorrection(e.target.checked)} />
          <span>
            Correction of an earlier entry
            <span className="block text-xs font-normal text-ink-soft">Tick if the value is lower than the latest reading on purpose. A note is required.</span>
          </span>
        </label>
        {isCorrection && (
          <Field label="Correction note">
            <input className={inputClass} required maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        )}
        <FormError message={saveError} />
        <button type="submit" disabled={saving || !kmInput} className={btnSecondary}>
          {saving ? "Saving…" : "Save reading"}
        </button>
      </form>
    </div>
  );
}
