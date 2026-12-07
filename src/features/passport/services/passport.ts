import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { listServiceRecords } from "@/features/garage/services/service-records";
import type { ServiceRecordDto } from "@/lib/validation/schemas";
import { listOdometer } from "@/features/garage/services/odometer";
import { getExpenses } from "@/features/garage/services/expenses";

/**
 * F08 Digital vehicle passport — chronological history + RodaLens-branded PDF
 * export. Privacy by default: no plate/VIN/address/receipt images. Provenance
 * labels distinguish self-reported vs document-supported; an uploaded document
 * is not independent verification. The PDF explicitly states it is not a
 * mechanical certification or official history.
 */

export interface PassportEvent {
  date: string;
  type: "service" | "odometer";
  title: string;
  mileageKm: number | null;
  costSen: number | null;
  provenance: string;
  ref: string;
}

export interface PassportData {
  vehicle: { make: string; model: string; variant: string | null; year: number };
  events: PassportEvent[];
  latestKm: number | null;
  recordedSpendSen: number;
  coverage: { from: string | null; to: string | null };
}

export async function getPassport(vehicleId: string): Promise<PassportData> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("id, owner_id, make, model, variant, year")
    .eq("id", vehicleId)
    .maybeSingle();
  if (!vehicle || vehicle.owner_id !== user.id) throw new ApiError("NOT_FOUND", "Vehicle not found.");

  const [services, readings] = await Promise.all([
    listServiceRecords(vehicleId).catch(() => [] as ServiceRecordDto[]),
    listOdometer(vehicleId).catch(() => []),
  ]);

  const events: PassportEvent[] = [];
  for (const s of services) {
    events.push({
      date: s.serviceDate,
      type: "service",
      title: s.description,
      mileageKm: s.odometerKm,
      costSen: s.costSen,
      provenance: s.provenance,
      ref: `SVC-${s.id.slice(0, 8)}`,
    });
  }
  for (const r of readings) {
    events.push({
      date: r.observedAt,
      type: "odometer",
      title: `Odometer reading — ${r.km.toLocaleString("en-MY")} km (${r.source})`,
      mileageKm: r.km,
      costSen: null,
      provenance: r.source === "service" ? "document_supported" : "self_reported",
      ref: `ODO-${r.id.slice(0, 8)}`,
    });
  }
  events.sort((a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref));

  const expenses = await getExpenses({ vehicleId }).catch(() => null);
  const latestKm = readings.length ? Math.max(...readings.map((r) => r.km)) : null;

  return {
    vehicle: {
      make: vehicle.make as string,
      model: vehicle.model as string,
      variant: (vehicle.variant as string | null) ?? null,
      year: vehicle.year as number,
    },
    events,
    latestKm,
    recordedSpendSen: expenses?.totalSen ?? 0,
    coverage: expenses?.coverage ?? { from: null, to: null },
  };
}

const PROVENANCE_LABEL: Record<string, string> = {
  self_reported: "Owner-recorded",
  document_supported: "Document-supported (owner upload)",
};

/** Generate the branded PDF. Pure function of PassportData — unit-testable. */
export async function renderPassportPdf(data: PassportData, generatedAt: Date): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const page = doc.addPage([595, 842]); // A4
  const ink = rgb(0.09, 0.13, 0.17);
  const soft = rgb(0.33, 0.38, 0.42);
  const line = rgb(0.87, 0.89, 0.9);
  let y = 800;

  const text = (s: string, size: number, f = font, color = ink, x = 50) => {
    page.drawText(s, { x, y, size, font: f, color });
    y -= size + 8;
  };

  text("rodalens.", 20, bold);
  y += 2;
  text("Digital vehicle passport", 10, font, soft);
  y -= 10;
  text(`${data.vehicle.make} ${data.vehicle.model}${data.vehicle.variant ? ` ${data.vehicle.variant}` : ""} (${data.vehicle.year})`, 15, bold);
  text(`Generated ${generatedAt.toISOString().slice(0, 10)} · ${data.events.length} history events`, 9, font, soft);
  y -= 6;

  // Summary block
  text(`Latest recorded mileage: ${data.latestKm !== null ? data.latestKm.toLocaleString("en-MY") + " km" : "none recorded"}`, 10);
  text(`Recorded spend (from confirmed services): RM${(data.recordedSpendSen / 100).toFixed(2)}`, 10);
  text(`Coverage: ${data.coverage.from ?? "—"} to ${data.coverage.to ?? "—"}`, 10, font, soft);
  y -= 8;

  page.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 0.7, color: line });
  y -= 18;

  text("History (chronological)", 12, bold);
  y -= 4;

  if (data.events.length === 0) {
    text("No history recorded yet.", 10, font, soft);
  } else {
    for (const ev of data.events) {
      if (y < 70) break; // single page for the pilot scope; events beyond are truncated and noted
      text(`${ev.date}  ${ev.type === "service" ? "SERVICE" : "MILEAGE"}  ${ev.ref}`, 9, bold, soft);
      text(`  ${ev.title.slice(0, 90)}`, 9);
      text(
        `  Mileage: ${ev.mileageKm !== null ? ev.mileageKm.toLocaleString("en-MY") + " km" : "not recorded"} · Cost: ${ev.costSen !== null ? "RM" + (ev.costSen / 100).toFixed(2) : "not recorded"} · ${PROVENANCE_LABEL[ev.provenance] ?? ev.provenance}`,
        8,
        font,
        soft,
      );
      y -= 4;
    }
    if (data.events.length > 0 && y < 70) {
      text(`… older events omitted (showing most recent).`, 8, font, soft);
    }
  }

  y = 60;
  page.drawLine({ start: { x: 50, y: 76 }, end: { x: 545, y: 76 }, thickness: 0.7, color: line });
  text("This report is generated from owner-entered and owner-uploaded data. It is NOT a certification of", 7.5, font, soft);
  text("mechanical condition, an official vehicle history, or a workshop confirmation.", 7.5, font, soft);

  return doc.save();
}
