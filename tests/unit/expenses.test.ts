import { describe, it, expect, vi, beforeEach } from "vitest";
import { sharedMock } from "./helpers/supabase-mock";

vi.mock("@/lib/supabase/server", () => sharedMock());

import { getExpenses } from "@/features/garage/services/expenses";

const OWNER = "singleton-owner";

describe("F04 expense accounting", () => {
  beforeEach(() => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: OWNER, make: "Honda", model: "City" }],
      service_records: [],
      odometer_readings: [],
    });
  });

  it("counts each document-supported record exactly once; invoices/quotes are not summed again", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: OWNER, make: "Honda", model: "City" }],
      // A completed RM200 repair → writeback created ONE service record with the line cost.
      // (The invoice total and quote total are deliberately NOT present as separate spend rows.)
      service_records: [
        { id: "s-1", vehicle_id: "v-1", service_date: "2026-12-01", category_code: "engine_oil", description: "Oil service", cost_sen: 20000, provenance: "document_supported" },
        { id: "s-2", vehicle_id: "v-1", service_date: "2026-11-01", category_code: "battery", description: "Battery", cost_sen: 30000, provenance: "self_reported" },
      ],
      odometer_readings: [],
    });
    const s = await getExpenses({});
    expect(s.totalSen).toBe(50000); // 200 + 300, counted once each
  });

  it("records without cost are a coverage gap, never RM0", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: OWNER, make: "Honda", model: "City" }],
      service_records: [
        { id: "s-1", vehicle_id: "v-1", service_date: "2026-12-01", category_code: "other", description: "Inspection", cost_sen: null, provenance: "self_reported" },
      ],
      odometer_readings: [],
    });
    const s = await getExpenses({});
    expect(s.totalSen).toBe(0);
    expect(s.recordsWithoutCost).toBe(1);
    expect(s.records[0].costSen).toBeNull();
  });

  it("zero-distance period yields no cost/km", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: OWNER, make: "Honda", model: "City" }],
      service_records: [
        { id: "s-1", vehicle_id: "v-1", service_date: "2026-12-01", category_code: "engine_oil", description: "x", cost_sen: 10000, provenance: "document_supported" },
      ],
      odometer_readings: [
        { vehicle_id: "v-1", km: 50000, observed_at: "2026-12-01" },
        { vehicle_id: "v-1", km: 50000, observed_at: "2026-12-06" }, // no distance
      ],
    });
    const s = await getExpenses({});
    expect(s.costPerKm).toBeNull();
  });

  it("cost/km computed on confirmed compatible span", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: OWNER, make: "Honda", model: "City" }],
      service_records: [
        { id: "s-1", vehicle_id: "v-1", service_date: "2026-12-01", category_code: "engine_oil", description: "x", cost_sen: 10000, provenance: "document_supported" },
      ],
      odometer_readings: [
        { vehicle_id: "v-1", km: 40000, observed_at: "2026-11-01" },
        { vehicle_id: "v-1", km: 41000, observed_at: "2026-12-01" },
      ],
    });
    const s = await getExpenses({});
    expect(s.costPerKm).toBe(0.1); // RM100 / 1000 km
  });

  it("cross-owner vehicles are excluded from all-vehicle views", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: OWNER, make: "Honda", model: "City" }],
      // Row for another user's vehicle must not appear even if present in service_records
      service_records: [
        { id: "s-1", vehicle_id: "v-other", service_date: "2026-12-01", category_code: "engine_oil", description: "someone else", cost_sen: 99000, provenance: "document_supported" },
      ],
      odometer_readings: [],
    });
    const s = await getExpenses({});
    expect(s.records.length).toBe(0);
    expect(s.totalSen).toBe(0);
  });

  it("unknown category buckets as other_uncategorised", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: OWNER, make: "Honda", model: "City" }],
      service_records: [
        { id: "s-1", vehicle_id: "v-1", service_date: "2026-12-01", category_code: "custom_widget_wrap", description: "x", cost_sen: 5000, provenance: "self_reported" },
      ],
      odometer_readings: [],
    });
    const s = await getExpenses({});
    expect(s.records[0].categoryCode).toBe("other_uncategorised");
  });
});
