import { describe, it, expect, vi } from "vitest";
import { sharedMock } from "./helpers/supabase-mock";

vi.mock("@/lib/supabase/server", () => sharedMock());

const mockAnswer = vi.fn();
vi.mock("@/lib/ai/adapter", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai/adapter")>();
  return {
    ...actual,
    getAiAdapter: () => ({
      provider: "ilmu", configured: true,
      extractDocument: vi.fn(), extractOdometer: vi.fn(),
      answerQuestion: mockAnswer,
    }),
  };
});

import { askRodaLens } from "@/features/ask/services/ask";

const OWNER = "singleton-owner";

describe("RC: citation integrity", () => {
  it("every returned source is derived from the owner's retrieved records only", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: OWNER, make: "Honda", model: "City", variant: null, year: 2024 }],
      odometer_readings: [{ vehicle_id: "v-1", km: 15000, observed_at: "2026-12-01", owner_id: OWNER }],
      service_records: [
        { id: "s-1", vehicle_id: "v-1", owner_id: OWNER, service_date: "2026-06-01", category_code: "engine_oil", description: "Oil change", cost_sen: 17863, provenance: "document_supported" },
        // another user's record must never enter context
        { id: "s-other", vehicle_id: "v-other", owner_id: "other", service_date: "2026-08-01", category_code: "engine_oil", description: "Other user's service", cost_sen: 1, provenance: "document_supported" },
      ],
    });
    sharedMock().__odometer = [{ km: 15000, observed_at: "2026-12-01" }];
    // Model tries to cite a fabricated record from another user:
    mockAnswer.mockResolvedValue({
      answer: "Your other-user service happened in August.",
      sourceIds: ["REF-SVC-1"], // index 1 would be the foreign record if it leaked
    });
    const r = await askRodaLens("v-1", "services?");
    // The foreign record must never appear in any source, even via fallback citations
    expect(r.sources.some((s) => s.detail.includes("Other user") || s.label.includes("Other user"))).toBe(false);
    // Any service-record citation must be the owner's own
    const svcCitations = r.sources.filter((s) => s.kind === "service_record");
    expect(svcCitations.every((s) => s.detail.includes("2026-06-01"))).toBe(true);
  });

  it("empty citation list falls back to top retrieved sources (all owner-owned)", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: OWNER, make: "Honda", model: "City", variant: null, year: 2024 }],
      odometer_readings: [{ vehicle_id: "v-1", km: 15000, observed_at: "2026-12-01", owner_id: OWNER }],
      service_records: [],
    });
    sharedMock().__odometer = [{ km: 15000, observed_at: "2026-12-01" }];
    mockAnswer.mockResolvedValue({ answer: "ok", sourceIds: [] });
    const r = await askRodaLens("v-1", "mileage?");
    expect(r.sources.length).toBeGreaterThan(0);
    expect(r.sources.every((s) => s.ref.startsWith("REF-"))).toBe(true);
  });
});
