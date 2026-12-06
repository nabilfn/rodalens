"use client";

import { useState } from "react";
import { Field, inputClass, SubmitButton, FormError, useApi } from "@/components/shared/forms";

export function AddVehicleForm() {
  const { pending, error, call } = useApi();
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [variant, setVariant] = useState("");
  const [year, setYear] = useState("");
  const [plate, setPlate] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const data = await call("/api/v1/vehicles", {
      method: "POST",
      body: JSON.stringify({
        make,
        model,
        variant: variant || null,
        year: Number(year),
        plate: plate || null,
      }),
    });
    if (data) {
      setMake(""); setModel(""); setVariant(""); setYear(""); setPlate("");
    }
  }

  const maxYear = new Date().getFullYear() + 1;

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Make">
          <input className={inputClass} required maxLength={50} value={make} onChange={(e) => setMake(e.target.value)} placeholder="e.g. Perodua" />
        </Field>
        <Field label="Model">
          <input className={inputClass} required maxLength={80} value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. Myvi" />
        </Field>
        <Field label="Variant (optional)">
          <input className={inputClass} maxLength={80} value={variant} onChange={(e) => setVariant(e.target.value)} placeholder="e.g. 1.5 AV" />
        </Field>
        <Field label="Year">
          <input className={inputClass} required type="number" min={1950} max={maxYear} value={year} onChange={(e) => setYear(e.target.value)} />
        </Field>
        <Field label="Plate (optional)" hint="Private; never shared or shown publicly.">
          <input className={inputClass} maxLength={15} value={plate} onChange={(e) => setPlate(e.target.value)} />
        </Field>
      </div>
      <FormError message={error} />
      <SubmitButton pending={pending} label="Add vehicle" />
    </form>
  );
}

export function ArchiveVehicleButton({ vehicleId }: { vehicleId: string }) {
  const { pending, error, call } = useApi();
  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm("Archive this vehicle? Its history is kept but it is hidden from your garage.")) return;
          void call(`/api/v1/vehicles/${vehicleId}`, {
            method: "PATCH",
            body: JSON.stringify({ archivedAt: new Date().toISOString() }),
          });
        }}
        className="inline-flex min-h-11 items-center rounded-control border border-line bg-white px-3 py-2 text-sm font-medium text-ink hover:bg-offwhite disabled:opacity-50"
      >
        {pending ? "Archiving…" : "Archive vehicle"}
      </button>
      <FormError message={error} />
    </div>
  );
}
