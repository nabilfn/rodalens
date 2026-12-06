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

  it("treats another owner's vehicle as not found", async () => {
    sharedMock().__setTables({ vehicles: [{ id: "v-1", owner_id: "owner-b" }], odometer_readings: [] });
    await expect(
      addOdometerReading("v-1", { km: 100, observedAt: "2026-12-01", source: "manual", note: null, isCorrection: false }),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "NOT_FOUND");
  });
});
