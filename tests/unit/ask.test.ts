import { describe, it, expect, vi, beforeEach } from "vitest";
import { sharedMock } from "./helpers/supabase-mock";

vi.mock("@/lib/supabase/server", () => sharedMock());

// Deterministic services (real implementations run against the mock); ILMU mocked.
const mockAnswer = vi.fn();
vi.mock("@/lib/ai/adapter", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai/adapter")>();
  return {
    ...actual,
    getAiAdapter: () => ({
      provider: "ilmu",
      configured: true,
      extractDocument: vi.fn(),
      extractOdometer: vi.fn(),
      answerQuestion: mockAnswer,
    }),
  };
});

import { askRodaLens } from "@/features/ask/services/ask";
import { ApiError } from "@/lib/api/envelope";

const OWNER = "singleton-owner";

function setup() {
  sharedMock().__setTables({
    vehicles: [{ id: "v-1", owner_id: OWNER, make: "Honda", model: "City", variant: null, year: 2024 }],
    odometer_readings: [{ vehicle_id: "v-1", km: 15000, observed_at: "2026-12-01", owner_id: OWNER }],
    service_records: [
      { id: "s-1", vehicle_id: "v-1", owner_id: OWNER, service_date: "2026-06-01", category_code: "engine_oil", description: "Oil change", cost_sen: 17863, provenance: "document_supported" },
    ],
  });
  sharedMock().__odometer = [{ km: 15000, observed_at: "2026-12-01" }];
}

describe("F07 Ask grounding", () => {
  beforeEach(() => {
    setup();
    mockAnswer.mockReset();
  });

  it("rejects over-long questions", async () => {
    await expect(askRodaLens("v-1", "x".repeat(501))).rejects.toSatisfy(
      (e: unknown) => e instanceof ApiError && e.code === "VALIDATION_ERROR",
    );
  });

  it("cross-owner vehicle → not found", async () => {
    sharedMock().__setTables({ vehicles: [{ id: "v-1", owner_id: "other" }], odometer_readings: [], service_records: [] });
    await expect(askRodaLens("v-1", "what?")).rejects.toSatisfy(
      (e: unknown) => e instanceof ApiError && e.code === "NOT_FOUND",
    );
  });

  it("insufficient data → honest answer without calling ILMU", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: OWNER, make: "Honda", model: "City", variant: null, year: 2024 }],
      odometer_readings: [], service_records: [],
    });
    const r = await askRodaLens("v-1", "What is due?");
    expect(r.warnings).toContain("insufficient_data");
    expect(mockAnswer).not.toHaveBeenCalled();
  });

  it("citations validated against the allowlist — fake refs dropped", async () => {
    mockAnswer.mockResolvedValue({ answer: "Oil service was 2026-06-01.", sourceIds: ["REF-SVC-0", "REF-FAKE-999"] });
    const r = await askRodaLens("v-1", "When did I last service?");
    expect(r.sources.map((s) => s.ref)).not.toContain("REF-FAKE-999");
    expect(r.sources.length).toBeGreaterThan(0);
  });

  it("context includes odometer, service and expenses; expenses counted once", async () => {
    mockAnswer.mockImplementation(async ({ context }: { context: string }) => {
      // verify the deterministic values in context
      expect(context).toContain("15000 km");
      expect(context).toContain("178.63");
      return { answer: "ok", sourceIds: [] };
    });
    const r = await askRodaLens("v-1", "Summarise my history.");
    expect(r.answer).toBe("ok");
    expect(mockAnswer).toHaveBeenCalledTimes(1);
  });

  it("provider failure surfaces as error (honest unavailable state)", async () => {
    mockAnswer.mockRejectedValue(new Error("ask failed: transient"));
    await expect(askRodaLens("v-1", "anything")).rejects.toThrow();
  });
});
