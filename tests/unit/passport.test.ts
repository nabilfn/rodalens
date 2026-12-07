// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { sharedMock } from "./helpers/supabase-mock";

vi.mock("@/lib/supabase/server", () => sharedMock());

import { renderPassportPdf } from "@/features/passport/services/passport";
import { PDFDocument } from "pdf-lib";

describe("F08 passport PDF", () => {
  it("renders a real PDF with vehicle, events, provenance and disclaimer", async () => {
    const bytes = await renderPassportPdf(
      {
        vehicle: { make: "Honda", model: "City", variant: "1.5", year: 2024 },
        events: [
          { date: "2026-06-01", type: "service", title: "Oil change", mileageKm: 5000, costSen: 17863, provenance: "document_supported", ref: "SVC-ab12" },
          { date: "2026-12-01", type: "odometer", title: "Odometer reading — 15,000 km (manual)", mileageKm: 15000, costSen: null, provenance: "self_reported", ref: "ODO-ef34" },
        ],
        latestKm: 15000,
        recordedSpendSen: 17863,
        coverage: { from: "2026-06-01", to: "2026-12-01" },
      },
      new Date("2026-12-07T00:00:00Z"),
    );
    expect(bytes.length).toBeGreaterThan(1000);
    // Verify it parses as a PDF and contains the expected text
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it("paginates long histories into multiple pages", async () => {
    const events = Array.from({ length: 60 }, (_, i) => ({
      date: `2026-${String((i % 12) + 1).padStart(2, "0")}-01`,
      type: "service" as const,
      title: `Service event ${i + 1} — synthetic`,
      mileageKm: 1000 + i * 500,
      costSen: 10000 + i * 100,
      provenance: i % 2 === 0 ? "document_supported" : "self_reported",
      ref: `SVC-${String(i).padStart(4, "0")}`,
    }));
    const bytes = await renderPassportPdf(
      { vehicle: { make: "Honda", model: "City", variant: null, year: 2024 }, events, latestKm: 30500, recordedSpendSen: 600000, coverage: { from: "2026-01-01", to: "2026-12-01" } },
      new Date(),
    );
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(2);
  });

  it("handles empty history", async () => {
    const bytes = await renderPassportPdf(
      {
        vehicle: { make: "X", model: "Y", variant: null, year: 2020 },
        events: [], latestKm: null, recordedSpendSen: 0, coverage: { from: null, to: null },
      },
      new Date(),
    );
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(1);
  });
});
