"use client";

import { useState } from "react";
import { Field, inputClass, SubmitButton, FormError, useApi } from "@/components/shared/forms";

export function CreateSessionForm({
  vehicles,
  onCreated,
}: {
  vehicles: Array<{ id: string; make: string; model: string; year: number }>;
  onCreated?: () => void;
}) {
  const { pending, error, call } = useApi();
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [workshopLabel, setWorkshopLabel] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const data = await call("/api/v1/sessions", {
      method: "POST",
      body: JSON.stringify({
        vehicleId,
        title,
        workshopLabel: workshopLabel || null,
      }),
    });
    if (data && onCreated) onCreated();
  }

  if (vehicles.length === 0) {
    return <p className="text-sm text-titanium">Create a vehicle in the Garage first.</p>;
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Vehicle">
        <select className={inputClass} value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.make} {v.model} ({v.year})
            </option>
          ))}
        </select>
      </Field>
      <Field label="What is this repair for?">
        <input className={inputClass} required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. 60,000 km major service" />
      </Field>
      <Field label="Workshop name (optional)" hint="A label for your own records only — the workshop does not need an account.">
        <input className={inputClass} maxLength={120} value={workshopLabel} onChange={(e) => setWorkshopLabel(e.target.value)} />
      </Field>
      <FormError message={error} />
      <SubmitButton pending={pending} label="Start repair session" />
    </form>
  );
}
