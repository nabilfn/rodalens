"use client";

import { useState } from "react";
import { Field, inputClass, SubmitButton, FormError, Money, useApi } from "@/components/shared/forms";
import { KNOWN_CATEGORY_CODES } from "@/lib/validation/schemas";

const CATEGORY_LABELS: Record<string, string> = {
  engine_oil: "Engine oil", oil_filter: "Oil filter", air_filter: "Air filter",
  cabin_filter: "Cabin filter", transmission_fluid: "Transmission fluid",
  brake_pad_front: "Brake pads (front)", brake_pad_rear: "Brake pads (rear)",
  brake_fluid: "Brake fluid", coolant: "Coolant", tyre_rotation: "Tyre rotation",
  tyre_replacement: "Tyre replacement", battery: "Battery", labour: "Labour",
  other: "Other",
};

export function CategoryLabel({ code }: { code: string }) {
  return CATEGORY_LABELS[code] ?? code;
}

export { CATEGORY_LABELS };

export function AddServiceForm({ vehicleId }: { vehicleId: string }) {
  const { pending, error, call } = useApi();
  const [serviceDate, setServiceDate] = useState("");
  const [odometerKm, setOdometerKm] = useState("");
  const [categoryCode, setCategoryCode] = useState("engine_oil");
  const [description, setDescription] = useState("");
  const [partBrand, setPartBrand] = useState("");
  const [partNumber, setPartNumber] = useState("");
  const [cost, setCost] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body: Record<string, unknown> = {
      serviceDate,
      categoryCode,
      description,
      odometerKm: odometerKm ? Number(odometerKm) : null,
      partBrand: partBrand || null,
      partNumber: partNumber || null,
      costSen: cost ? Math.round(parseFloat(cost) * 100) : null,
    };
    const data = await call(`/api/v1/vehicles/${vehicleId}/services`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (data) {
      setServiceDate(""); setOdometerKm(""); setDescription("");
      setPartBrand(""); setPartNumber(""); setCost("");
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Service date">
          <input className={inputClass} required type="date" value={serviceDate} onChange={(e) => setServiceDate(e.target.value)} />
        </Field>
        <Field label="Odometer at service (optional)">
          <input className={inputClass} type="number" min={0} value={odometerKm} onChange={(e) => setOdometerKm(e.target.value)} />
        </Field>
        <Field label="Category">
          <select className={inputClass} value={categoryCode} onChange={(e) => setCategoryCode(e.target.value)}>
            {KNOWN_CATEGORY_CODES.map((c) => (
              <option key={c} value={c}>{CATEGORY_LABELS[c] ?? c}</option>
            ))}
          </select>
        </Field>
        <Field label="Cost (RM, optional)">
          <input className={inputClass} type="number" step="0.01" min={0} value={cost} onChange={(e) => setCost(e.target.value)} placeholder="e.g. 128.50" />
        </Field>
      </div>
      <Field label="Description">
        <input className={inputClass} required maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What was done?" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Part brand (optional)">
          <input className={inputClass} maxLength={100} value={partBrand} onChange={(e) => setPartBrand(e.target.value)} />
        </Field>
        <Field label="Part number (optional)">
          <input className={inputClass} maxLength={100} value={partNumber} onChange={(e) => setPartNumber(e.target.value)} />
        </Field>
      </div>
      <FormError message={error} />
      <SubmitButton pending={pending} label="Save service record" />
    </form>
  );
}

export function ServiceCost({ sen }: { sen: number | null }) {
  return <Money sen={sen} />;
}
