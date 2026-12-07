import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFFont, type RGB } from "pdf-lib";
import { listServiceRecords } from "@/features/garage/services/service-records";
import type { ServiceRecordDto } from "@/lib/validation/schemas";
import { listOdometer } from "@/features/garage/services/odometer";
import { getExpenses } from "@/features/garage/services/expenses";

/**
 * F08 Digital vehicle passport — chronological history + RodaLens-branded PDF
 * export (multi-page). Privacy by default: no plate/VIN/address/receipt
 * images. Provenance labels distinguish self-reported vs document-supported;
 * an uploaded document is not independent verification. Every page carries
 * the non-certification disclaimer.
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

const PAGE_W = 595, PAGE_H = 842, MARGIN = 50, FOOTER_Y = 60;

/** Generate the branded multi-page PDF. Pure function of PassportData. */
export async function renderPassportPdf(data: PassportData, generatedAt: Date): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const ink = rgb(0.09, 0.13, 0.17);
  const soft = rgb(0.33, 0.38, 0.42);
  const line = rgb(0.87, 0.89, 0.9);

  let page: PDFPage = doc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - 42;

  const draw = (s: string, x: number, yy: number, size: number, f: PDFFont, color: RGB) =>
    page.drawText(s, { x, y: yy, size, font: f, color });
  // note: draw uses the captured `page`; page-break rebinding happens below via local drawOn
  const text = (s: string, size: number, f = font, color = ink, x = MARGIN) => {
    page.drawText(s, { x, y, size, font: f, color });
    y -= size + 8;
  };

  function footer(p: PDFPage, f: PDFFont, color: RGB) {
    p.drawLine({ start: { x: MARGIN, y: FOOTER_Y + 16 }, end: { x: PAGE_W - MARGIN, y: FOOTER_Y + 16 }, thickness: 0.7, color });
    p.drawText("This report is generated from owner-entered and owner-uploaded data. It is NOT a certification of", { x: MARGIN, y: FOOTER_Y, size: 7.5, font: f, color });
    p.drawText("mechanical condition, an official vehicle history, or a workshop confirmation.", { x: MARGIN, y: FOOTER_Y - 10, size: 7.5, font: f, color });
  }

  // Header
  text("rodalens.", 20, bold);
  y += 2;
  text("Digital vehicle passport", 10, font, soft);
  y -= 10;
  text(`${data.vehicle.make} ${data.vehicle.model}${data.vehicle.variant ? ` ${data.vehicle.variant}` : ""} (${data.vehicle.year})`, 15, bold);
  text(`Generated ${generatedAt.toISOString().slice(0, 10)} · ${data.events.length} history event${data.events.length === 1 ? "" : "s"}`, 9, font, soft);
  y -= 6;
  text(`Latest recorded mileage: ${data.latestKm !== null ? data.latestKm.toLocaleString("en-MY") + " km" : "none recorded"}`, 10);
  text(`Recorded spend (from confirmed services): RM${(data.recordedSpendSen / 100).toFixed(2)}`, 10);
  text(`Coverage: ${data.coverage.from ?? "—"} to ${data.coverage.to ?? "—"}`, 10, font, soft);
  y -= 8;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_W - MARGIN, y }, thickness: 0.7, color: line });
  y -= 18;
  text("History (chronological)", 12, bold);
  y -= 4;

  if (data.events.length === 0) {
    text("No history recorded yet.", 10, font, soft);
  } else {
    for (let i = 0; i < data.events.length; i++) {
      if (y < 110) {
        footer(page, font, soft);
        page = doc.addPage([PAGE_W, PAGE_H]);
        y = PAGE_H - 42;
        draw(`${data.vehicle.make} ${data.vehicle.model} — passport (continued)`, MARGIN, y, 11, bold, ink);
        y -= 26;
      }
      const ev = data.events[i];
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
  }

  footer(page, font, soft);
  return doc.save();
}
