import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { sharedMock } from "./helpers/supabase-mock";

vi.mock("@/lib/supabase/server", () => sharedMock());

import { getBudgetPlan } from "@/features/garage/services/budget";
import { ApiError } from "@/lib/api/envelope";

const OWNER = "singleton-owner";
const VEHICLE = { id: "v-1", owner_id: OWNER, make: "Honda", model: "City" };

function baseSetup() {
  sharedMock().__setTables({
    vehicles: [VEHICLE, { ...VEHICLE, make: "Honda", model: "City" }],
    odometer_readings: [],
    service_records: [],
  });
  sharedMock().__odometer = [];
}

// Time is mocked to a fixed date
const NOW = new Date("2026-12-07T00:00:00Z");

describe("F09 budget planner", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    baseSetup();
  });
  afterEach(() => vi.useRealTimers());

  it("unknown timing when no history recorded — never invented", async () => {
    sharedMock().__setTables({
      vehicles: [VEHICLE],
      maintenance_rules: [],
      odometer_readings: [],
      service_records: [],
    });
    // direct rule insertion via setTables for reminders service
    sharedMock().__setTables({
      vehicles: [VEHICLE],
      maintenance_rules: [{ id: "r-1", make: "Honda", model: "City", category_code: "engine_oil", interval_km: 10000, interval_months: 6, source_title: "s", verification_status: "verified" }],
      odometer_readings: [],
      service_records: [],
    });
    const plan = await getBudgetPlan("v-1", 6, null);
    const c = plan.candidates.find((x) => x.categoryCode === "engine_oil");
    expect(c?.status).toBe("unknown_timing");
    expect(c?.estimatedCostSen).toBeNull();
  });

  it("time-based due within horizon counted; sen ceiling for monthly target", async () => {
    sharedMock().__setTables({
      vehicles: [VEHICLE],
      maintenance_rules: [{ id: "r-1", make: "Honda", model: "City", category_code: "engine_oil", interval_km: null, interval_months: 6, source_title: "s", verification_status: "verified" }],
      odometer_readings: [],
      service_records: [{ id: "s-1", vehicle_id: "v-1", owner_id: OWNER, service_date: "2026-07-15", category_code: "engine_oil", description: "x", cost_sen: null, provenance: "self_reported" }],
      price_references: [
        { make: "Honda", model: "City", category_code: "engine_oil", amount_sen: 17863, quantity: 1, source_group: "honda-official", source_title: "Honda", status: "eligible" },
        { make: "Honda", model: "City", category_code: "engine_oil", amount_sen: 18000, quantity: 1, source_group: "workshop-1", source_title: "W1", status: "eligible" },
        { make: "Honda", model: "City", category_code: "engine_oil", amount_sen: 19000, quantity: 1, source_group: "workshop-2", source_title: "W2", status: "eligible" },
        { make: "Honda", model: "City", category_code: "engine_oil", amount_sen: 17000, quantity: 1, source_group: "workshop-3", source_title: "W3", status: "eligible" },
        { make: "Honda", model: "City", category_code: "engine_oil", amount_sen: 18500, quantity: 1, source_group: "workshop-4", source_title: "W4", status: "eligible" },
      ],
    });
    const plan = await getBudgetPlan("v-1", 6, null);
    const c = plan.candidates.find((x) => x.categoryCode === "engine_oil");
    // last 2026-07-15 + 6 months = 2027-01-15 → within horizon (2027-06-07)
    expect(c?.status).toBe("estimated");
    expect(c?.dueDate).toBe("2027-01-15");
    expect(c?.dueBasis).toBe("time");
    // median of [17000,17863,18000,18500,19000] = 18000
    expect(c?.estimatedCostSen).toBe(18000);
    expect(c?.costSource).toBe("curated_evidence");
    expect(plan.pricedSubtotalSen).toBe(18000);
    expect(plan.monthlyTargetSen).toBe(3000); // ceil(18000/6)
  });

  it("unpriced candidates counted, never RM0", async () => {
    sharedMock().__setTables({
      vehicles: [VEHICLE],
      maintenance_rules: [{ id: "r-1", make: "Honda", model: "City", category_code: "brake_fluid", interval_km: null, interval_months: 36, source_title: "s", verification_status: "verified" }],
      odometer_readings: [],
      service_records: [{ id: "s-1", vehicle_id: "v-1", owner_id: OWNER, service_date: "2026-12-01", category_code: "brake_fluid", description: "x", cost_sen: null, provenance: "self_reported" }],
      price_references: [],
    });
    const plan = await getBudgetPlan("v-1", 6, null);
    expect(plan.pricedSubtotalSen).toBe(0);
    expect(plan.monthlyTargetSen).toBeNull();
    expect(plan.candidates.every((c) => c.estimatedCostSen !== 0)).toBe(true);
  });

  it("distance+time: whichever first applies", async () => {
    sharedMock().__setTables({
      vehicles: [VEHICLE],
      maintenance_rules: [{ id: "r-1", make: "Honda", model: "City", category_code: "engine_oil", interval_km: 5000, interval_months: 6, source_title: "s", verification_status: "verified" }],
      odometer_readings: [
        { vehicle_id: "v-1", km: 10000, observed_at: "2026-11-01" },
        { vehicle_id: "v-1", km: 14000, observed_at: "2026-12-01" },
      ],
      service_records: [{ id: "s-1", vehicle_id: "v-1", owner_id: OWNER, service_date: "2026-10-01", category_code: "engine_oil", description: "x", cost_sen: null, provenance: "self_reported", odometer_km: 9000 }],
      price_references: [],
    });
    sharedMock().__odometer = [
      { km: 10000, observedAt: "2026-11-01" },
      { km: 14000, observedAt: "2026-12-01" },
    ];
    const plan = await getBudgetPlan("v-1", 12, null);
    const c = plan.candidates.find((x) => x.categoryCode === "engine_oil");
    // distance due: 9000+5000=14000 km → already reached; time due: 2027-04-01.
    // Service computes reminders via maintenance service; status uses lastService+interval.
    expect(c?.dueKm).toBe(14000);
  });

  it("cross-owner vehicle rejected", async () => {
    sharedMock().__setTables({ vehicles: [{ id: "v-1", owner_id: "other" }] });
    await expect(getBudgetPlan("v-1", 6, null)).rejects.toSatisfy(
      (e: unknown) => e instanceof ApiError && e.code === "NOT_FOUND",
    );
  });
});
