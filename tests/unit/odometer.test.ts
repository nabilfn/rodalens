import { describe, it, expect, vi, beforeEach } from "vitest";
import { sharedMock } from "./helpers/supabase-mock";

vi.mock("@/lib/supabase/server", () => sharedMock());

import { addOdometerReading, latestReading } from "@/features/garage/services/odometer";
import { ApiError } from "@/lib/api/envelope";

const ownerA = "singleton-owner";

describe("odometer service", () => {
  beforeEach(() => sharedMock().__setTables({}));

  it("rejects a backwards reading unless marked as correction", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: ownerA }],
      odometer_readings: [{ id: "od-0", km: 50000, observed_at: "2026-11-01", vehicle_id: "v-1", owner_id: ownerA }],
    });
    await expect(
      addOdometerReading("v-1", { km: 48000, observedAt: "2026-12-01", source: "manual", note: null, isCorrection: false }),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "CONFLICT");
  });

  it("requires a note for corrections", async () => {
    sharedMock().__setTables({ vehicles: [{ id: "v-1", owner_id: ownerA }], odometer_readings: [] });
    await expect(
      addOdometerReading("v-1", { km: 48000, observedAt: "2026-12-01", source: "manual", note: null, isCorrection: true }),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "VALIDATION_ERROR");
  });

  it("accepts a correction with a note", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: ownerA }],
      odometer_readings: [{ id: "od-0", km: 50000, observed_at: "2026-11-01", vehicle_id: "v-1", owner_id: ownerA }],
    });
    const dto = await addOdometerReading("v-1", {
      km: 48000, observedAt: "2026-12-01", source: "manual",
      note: "Previous entry was a typo", isCorrection: true,
    });
    expect(dto.km).toBe(48000);
    expect(dto.note).toBe("Previous entry was a typo");
  });

  it("latest reading is the newest observed_at, not max km", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: ownerA }],
      odometer_readings: [
        { id: "od-1", km: 60000, observed_at: "2026-11-01", vehicle_id: "v-1", owner_id: ownerA },
        { id: "od-2", km: 55000, observed_at: "2026-12-01", vehicle_id: "v-1", owner_id: ownerA },
      ],
    });
    const latest = await latestReading("v-1");
    expect(latest?.km).toBe(55000);
  });

  it("rejects future-dated readings", async () => {
    sharedMock().__setTables({ vehicles: [{ id: "v-1", owner_id: "singleton-owner" }], odometer_readings: [] });
    const future = new Date(Date.now() + 8 * 3600_000 + 7 * 86_400_000).toISOString().slice(0, 10);
    await expect(
      addOdometerReading("v-1", { km: 1000, observedAt: future, source: "manual", note: null, isCorrection: false }),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "VALIDATION_ERROR");
  });

  it("returns the existing row for an identical same-day reading (duplicate protection)", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: "singleton-owner" }],
      odometer_readings: [{ id: "od-dup", km: 5000, observed_at: "2026-12-02", vehicle_id: "v-1", owner_id: "singleton-owner" }],
    });
    const dto = await addOdometerReading("v-1", { km: 5000, observedAt: "2026-12-02", source: "manual", note: null, isCorrection: false });
    expect(dto.id).toBe("od-dup"); // existing row returned, not a duplicate insert
    // and no insert was issued
    expect(sharedMock().__inserted["odometer_readings"] ?? []).toHaveLength(0);
  });

  it("treats another owner's vehicle as not found", async () => {
    sharedMock().__setTables({ vehicles: [{ id: "v-1", owner_id: "owner-b" }], odometer_readings: [] });
    await expect(
      addOdometerReading("v-1", { km: 100, observedAt: "2026-12-01", source: "manual", note: null, isCorrection: false }),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "NOT_FOUND");
  });
});
