"use client";

import { useState } from "react";
import { Field, inputClass, SubmitButton, FormError, useApi } from "@/components/shared/forms";

export function AddReadingForm({ vehicleId }: { vehicleId: string }) {
  const { pending, error, call, setError } = useApi();
  const [km, setKm] = useState("");
  const [observedAt, setObservedAt] = useState("");
  const [note, setNote] = useState("");
  const [isCorrection, setIsCorrection] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body: Record<string, unknown> = {
      km: Number(km),
      observedAt,
      source: "manual",
      isCorrection,
    };
    if (note.trim()) body.note = note.trim();
    const data = await call(`/api/v1/vehicles/${vehicleId}/odometer`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (data) { setKm(""); setObservedAt(""); setNote(""); setIsCorrection(false); }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Odometer (km)">
          <input className={inputClass} required type="number" min={0} value={km} onChange={(e) => setKm(e.target.value)} placeholder="e.g. 58400" />
        </Field>
        <Field label="Date observed">
          <input className={inputClass} required type="date" value={observedAt} onChange={(e) => setObservedAt(e.target.value)} />
        </Field>
      </div>
      <label className="flex items-start gap-2 text-sm text-ink">
        <input type="checkbox" className="mt-1" checked={isCorrection} onChange={(e) => {
          setIsCorrection(e.target.checked);
          if (!e.target.checked) setError(null);
        }} />
        <span>
          This is a correction of an earlier entry
          <span className="block text-xs text-titanium">
            Tick only if the value is lower than the latest reading on purpose (e.g. a wrong entry was made before). A note is required.
          </span>
        </span>
      </label>
      {isCorrection && (
        <Field label="Correction note">
          <input className={inputClass} required maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why is this reading earlier?" />
        </Field>
      )}
      {!isCorrection && note.trim() && <input type="hidden" value={note} />}
      <FormError message={error} />
      <SubmitButton pending={pending} label="Save reading" />
    </form>
  );
}
