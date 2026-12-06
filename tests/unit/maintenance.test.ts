import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { sharedMock, type Row } from "./helpers/supabase-mock";
/**
 * Maintenance due logic (acceptance G2): time vs distance, unknown states,
 * provenance exposure — tested without a database.
 */

const now = new Date("2026-12-06T00:00:00Z");

vi.mock("@/lib/supabase/server", () => sharedMock());

import { getMaintenanceReminders } from "@/features/garage/services/maintenance";

const VEHICLE: Row = { id: "v-1", owner_id: "singleton-owner", make: "Perodua", model: "Myvi" };

function rule(overrides: Row = {}): Row {
  return {
    id: "r-1", make: "Perodua", model: "Myvi", category_code: "engine_oil",
    interval_km: 5000, interval_months: 6, source_title: "Perodua service booklet",
    source_url: null, verification_status: "verified", notes: null,
    ...overrides,
  };
}

describe("maintenance due logic", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    sharedMock().__setTables({ vehicles: [VEHICLE], maintenance_rules: [], odometer_readings: [], service_records: [] });
  });
  afterEach(() => vi.useRealTimers());

  it("no rules → no reminders", async () => {
    const reminders = await getMaintenanceReminders("v-1");
    expect(reminders).toHaveLength(0);
  });

  it("unknown when rule exists but no history", async () => {
    sharedMock().__setTables({ vehicles: [VEHICLE], maintenance_rules: [rule()], odometer_readings: [], service_records: [] });
    const [r] = await getMaintenanceReminders("v-1");
    expect(r.status).toBe("unknown");
    expect(r.estimatedDueKm).toBeNull();
    expect(r.estimatedDueDate).toBeNull();
    expect(r.sourceTitle).toBe("Perodua service booklet");
  });

  it("due on distance when km since exceeds interval", async () => {
    sharedMock().__setTables({
      vehicles: [VEHICLE],
      maintenance_rules: [rule()],
      odometer_readings: [{ id: "od-1", km: 58000, observed_at: "2026-12-01", vehicle_id: "v-1", owner_id: "singleton-owner" }],
      service_records: [{ id: "s-1", category_code: "engine_oil", service_date: "2026-08-01", odometer_km: 52000, vehicle_id: "v-1", owner_id: "singleton-owner" }],
    });
    const [r] = await getMaintenanceReminders("v-1");
    expect(r.status).toBe("due");
    expect(r.basis).toBe("distance");
    expect(r.distanceSinceKm).toBe(6000);
    expect(r.estimatedDueKm).toBe(57000);
  });

  it("due on time when months since exceeds interval", async () => {
    sharedMock().__setTables({
      vehicles: [VEHICLE],
      maintenance_rules: [rule({ interval_km: 10000 })],
      odometer_readings: [{ id: "od-1", km: 30000, observed_at: "2026-12-01", vehicle_id: "v-1", owner_id: "singleton-owner" }],
      service_records: [{ id: "s-1", category_code: "engine_oil", service_date: "2026-04-01", odometer_km: 28000, vehicle_id: "v-1", owner_id: "singleton-owner" }],
    });
    const [r] = await getMaintenanceReminders("v-1");
    expect(r.status).toBe("due");
    expect(r.basis).toBe("time");
    expect(r.monthsSince).toBe(8);
  });

  it("ok when within both intervals", async () => {
    sharedMock().__setTables({
      vehicles: [VEHICLE],
      maintenance_rules: [rule()],
      odometer_readings: [{ id: "od-1", km: 53000, observed_at: "2026-12-01", vehicle_id: "v-1", owner_id: "singleton-owner" }],
      service_records: [{ id: "s-1", category_code: "engine_oil", service_date: "2026-11-01", odometer_km: 52000, vehicle_id: "v-1", owner_id: "singleton-owner" }],
    });
    const [r] = await getMaintenanceReminders("v-1");
    expect(r.status).toBe("ok");
  });

  it("upcoming when close to interval", async () => {
    sharedMock().__setTables({
      vehicles: [VEHICLE],
      maintenance_rules: [rule()],
      odometer_readings: [{ id: "od-1", km: 54500, observed_at: "2026-12-01", vehicle_id: "v-1", owner_id: "singleton-owner" }],
      service_records: [{ id: "s-1", category_code: "engine_oil", service_date: "2026-10-15", odometer_km: 50000, vehicle_id: "v-1", owner_id: "singleton-owner" }],
    });
    const [r] = await getMaintenanceReminders("v-1");
    expect(r.status).toBe("upcoming");
  });

  it("latest reading surfaced is the newest observed_at row", async () => {
    sharedMock().__setTables({
      vehicles: [VEHICLE],
      maintenance_rules: [rule()],
      odometer_readings: [
        { id: "od-1", km: 60000, observed_at: "2026-11-01", vehicle_id: "v-1", owner_id: "singleton-owner" },
        { id: "od-2", km: 55000, observed_at: "2026-12-01", vehicle_id: "v-1", owner_id: "singleton-owner" },
      ],
      service_records: [{ id: "s-1", category_code: "engine_oil", service_date: "2026-06-01", odometer_km: 52000, vehicle_id: "v-1", owner_id: "singleton-owner" }],
    });
    const [r] = await getMaintenanceReminders("v-1");
    // 55000 (2026-12-01) is the newest confirmed reading, even though 60000 is higher.
    expect(r.latestReadingKm).toBe(55000);
    expect(r.distanceSinceKm).toBe(3000);
  });
});
