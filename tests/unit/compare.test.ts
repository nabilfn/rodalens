import { describe, it, expect, vi, beforeEach } from "vitest";
import { sharedMock } from "./helpers/supabase-mock";

vi.mock("@/lib/supabase/server", () => sharedMock());

import { createComparison } from "@/features/verify/services/compare";
import { ApiError } from "@/lib/api/envelope";

const OWNER = "singleton-owner";

function setup() {
  sharedMock().__setTables({
    vehicles: [{ id: "v-1", owner_id: OWNER }],
    repair_sessions: [
      { id: "s-1", owner_id: OWNER, vehicle_id: "v-1", workshop_label: "Workshop A" },
      { id: "s-2", owner_id: OWNER, vehicle_id: "v-1", workshop_label: "Workshop B" },
    ],
    quotes: [
      { id: "q-1", owner_id: OWNER, session_id: "s-1", version: 1, state: "confirmed", total_sen: 20000, adjustment_sen: 0 },
      { id: "q-2", owner_id: OWNER, session_id: "s-2", version: 1, state: "confirmed", total_sen: 22000, adjustment_sen: 0 },
    ],
    quote_lines: [
      { quote_id: "q-1", label: "Engine oil 5W-30", category_code: "engine_oil", quantity: 4, unit_sen: 3800, line_total_sen: 15200, part_brand: null, part_number: null, labour_scope: "installed" },
      { quote_id: "q-1", label: "Oil filter", category_code: "oil_filter", quantity: 1, unit_sen: 2500, line_total_sen: 2500, part_brand: null, part_number: null, labour_scope: "installed" },
      { quote_id: "q-1", label: "Labour", category_code: "labour", quantity: 1, unit_sen: 2300, line_total_sen: 2300, part_brand: null, part_number: null, labour_scope: "installed" },
      { quote_id: "q-2", label: "Engine oil 5W-30", category_code: "engine_oil", quantity: 4, unit_sen: 4000, line_total_sen: 16000, part_brand: null, part_number: null, labour_scope: "installed" },
      { quote_id: "q-2", label: "Oil filter", category_code: "oil_filter", quantity: 1, unit_sen: 2800, line_total_sen: 2800, part_brand: null, part_number: null, labour_scope: "installed" },
      { quote_id: "q-2", label: "Labour", category_code: "labour", quantity: 1, unit_sen: 3200, line_total_sen: 3200, part_brand: null, part_number: null, labour_scope: "installed" },
    ],
  });
}

describe("F02 Compare", () => {
  beforeEach(setup);

  it("matches identical items across quotes and reports totals with deltas", async () => {
    const r = await createComparison({ vehicleId: "v-1", purpose: "Oil service", quoteIds: ["q-1", "q-2"] });
    expect(r.matches.length).toBe(3);
    expect(r.cheapestQuoteId).toBe("q-1");
    expect(r.totalDeltaSen["q-2"]).toBe(2000);
    // Engine oil: q-1 15200 vs q-2 16000 → changed price visible
    const oil = r.matches.find((m) => m.displayName.includes("Engine oil"));
    expect(oil?.perQuote["q-1"]?.lineTotalSen).toBe(15200);
    expect(oil?.perQuote["q-2"]?.lineTotalSen).toBe(16000);
    expect(oil?.ambiguity).toBe("clear");
    expect(r.scopeWarning).toBeNull();
  });

  it("flags mixed scopes as ambiguous comparison", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: OWNER }],
      repair_sessions: [
        { id: "s-1", owner_id: OWNER, vehicle_id: "v-1", workshop_label: "A" },
        { id: "s-2", owner_id: OWNER, vehicle_id: "v-1", workshop_label: "B" },
      ],
      quotes: [
        { id: "q-1", owner_id: OWNER, session_id: "s-1", version: 1, state: "confirmed", total_sen: 15200, adjustment_sen: 0 },
        { id: "q-2", owner_id: OWNER, session_id: "s-2", version: 1, state: "confirmed", total_sen: 12000, adjustment_sen: 0 },
      ],
      quote_lines: [
        { quote_id: "q-1", label: "Engine oil 5W-30", category_code: "engine_oil", quantity: 4, unit_sen: 3800, line_total_sen: 15200, part_brand: null, part_number: null, labour_scope: "installed" },
        { quote_id: "q-2", label: "Engine oil 5W-30", category_code: "engine_oil", quantity: 4, unit_sen: 3000, line_total_sen: 12000, part_brand: null, part_number: null, labour_scope: "parts_only" },
      ],
    });
    const r = await createComparison({ vehicleId: "v-1", purpose: "Oil", quoteIds: ["q-1", "q-2"] });
    expect(r.scopeWarning).toContain("not directly comparable");
    const oil = r.matches.find((m) => m.displayName.includes("Engine oil"));
    expect(oil?.ambiguity).toBe("ambiguous");
  });

  it("rejects fewer than two confirmed quotes for the vehicle", async () => {
    await expect(
      createComparison({ vehicleId: "v-1", purpose: "x", quoteIds: ["q-1"] }),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "VALIDATION_ERROR");
  });

  it("rejects quotes belonging to another vehicle", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-9", owner_id: OWNER }],
      repair_sessions: [{ id: "s-1", owner_id: OWNER, vehicle_id: "v-1", workshop_label: null }],
      quotes: [
        { id: "q-1", owner_id: OWNER, session_id: "s-1", version: 1, state: "confirmed", total_sen: 1, adjustment_sen: 0 },
        { id: "q-2", owner_id: OWNER, session_id: "s-1", version: 2, state: "confirmed", total_sen: 2, adjustment_sen: 0 },
      ],
      quote_lines: [],
    });
    await expect(
      createComparison({ vehicleId: "v-9", purpose: "x", quoteIds: ["q-1", "q-2"] }),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "VALIDATION_ERROR");
  });

  it("cross-owner vehicle rejected", async () => {
    sharedMock().__setTables({
      vehicles: [{ id: "v-1", owner_id: "someone-else" }],
      repair_sessions: [], quotes: [], quote_lines: [],
    });
    await expect(
      createComparison({ vehicleId: "v-1", purpose: "x", quoteIds: ["q-1", "q-2"] }),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "NOT_FOUND");
  });
});
