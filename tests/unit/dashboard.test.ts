import { describe, it, expect, vi, beforeEach } from "vitest";
import { sharedMock } from "./helpers/supabase-mock";

vi.mock("@/lib/supabase/server", () => sharedMock());

// Maintenance reminders are a separate service; stub its output by mocking the module.
vi.mock("@/features/garage/services/maintenance", () => ({
  getMaintenanceReminders: async () => [
    { categoryCode: "engine_oil", status: "due", basis: "distance", intervalKm: 10000, intervalMonths: 6, lastServiceOdometerKm: 5000, lastServiceDate: "2026-06-01", latestReadingKm: 11000, latestReadingDate: "2026-12-01", distanceSinceKm: 6000, monthsSince: 6, estimatedDueKm: 15000, estimatedDueDate: null, ruleId: "r-1", sourceTitle: "s", sourceUrl: null, note: null },
  ],
}));
vi.mock("@/features/garage/services/odometer", () => ({
  listOdometer: async () => db.__odometer ?? [],
}));
vi.mock("@/features/repair/services/sessions", () => ({
  listSessions: async () => [],
}));

const db = {
  get __odometer() { return sharedMock().__odometer ?? []; },
  set __odometer(v: Array<Record<string, unknown>>) { sharedMock().__odometer = v; },
  __setTables: (t: Record<string, Array<Record<string, unknown>>>) => sharedMock().__setTables(t),
};

import { getDashboard, DRIVING_RATE_MIN_DAYS } from "@/features/garage/services/dashboard";

describe("F01 dashboard driving-rate rule", () => {
  beforeEach(() => {
    db.__setTables({ vehicles: [{ id: "v-1", owner_id: "singleton-owner", make: "Honda", model: "City", variant: null, year: 2024 }], service_records: [] });
  });

  it("requires at least two readings spanning >=14 days", async () => {
    db.__odometer = [
      { km: 10000, observedAt: "2026-12-01", source: "manual" },
      { km: 10100, observedAt: "2026-12-05", source: "manual" }, // only 4 days
    ];
    const d = await getDashboard("v-1");
    expect(d.drivingRate.kmPerDay).toBeNull();
    expect(d.drivingRate.note).toContain(String(DRIVING_RATE_MIN_DAYS));
  });

  it("computes rate over a qualifying span", async () => {
    db.__odometer = [
      { km: 10000, observedAt: "2026-11-01", source: "manual" },
      { km: 11500, observedAt: "2026-12-01", source: "manual" }, // 30 days, 1500 km
    ];
    const d = await getDashboard("v-1");
    expect(d.drivingRate.kmPerDay).toBe(50);
    expect(d.drivingRate.basedOn?.km).toBe(1500);
  });

  it("declines estimation when later reading is lower (correction)", async () => {
    db.__odometer = [
      { km: 12000, observedAt: "2026-11-01", source: "manual" },
      { km: 11000, observedAt: "2026-12-01", source: "manual" },
    ];
    const d = await getDashboard("v-1");
    expect(d.drivingRate.kmPerDay).toBeNull();
    expect(d.drivingRate.note).toContain("conflict");
  });

  it("estimates next service date from rate + distance interval", async () => {
    db.__odometer = [
      { km: 10000, observedAt: "2026-11-01", source: "manual" },
      { km: 11500, observedAt: "2026-12-01", source: "manual" }, // 50 km/day
    ];
    // reminder: lastService 5000 + interval 10000 → due 15000; remaining 3500 km → 70 days
    const d = await getDashboard("v-1");
    expect(d.estimatedNextServiceDate).toBe("2027-02-09");
  });

  it("recorded spend counts document-supported records only, exactly once", async () => {
    db.__setTables({
      vehicles: [{ id: "v-1", owner_id: "singleton-owner", make: "Honda", model: "City", variant: null, year: 2024 }],
      service_records: [
        { cost_sen: 20000, provenance: "document_supported", vehicle_id: "v-1" },
        { cost_sen: 5000, provenance: "self_reported", vehicle_id: "v-1" },
      ],
    });
    const d = await getDashboard("v-1");
    expect(d.spendTotalSen).toBe(20000); // quote totals and self-reported excluded
  });
});
