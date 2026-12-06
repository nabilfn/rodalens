import { describe, it, expect } from "vitest";
import { reconcile, type RecLine } from "@/features/protect/services/reconciliation-engine";

function line(overrides: Partial<RecLine> = {}): RecLine {
  return {
    lineId: overrides.lineId ?? Math.random().toString(36).slice(2),
    label: "Engine oil 5W-30",
    quantity: 1,
    unitSen: 12000,
    lineTotalSen: 12000,
    categoryCode: "engine_oil",
    partBrand: null,
    partNumber: null,
    labourScope: "installed",
    ...overrides,
  };
}

describe("reconciliation engine (acceptance P1)", () => {
  it("zero delta with identical lines: all matched, delta 0", () => {
    const snap = [line({ lineId: "a" }), line({ lineId: "b", label: "Oil filter", lineTotalSen: 8000, unitSen: 8000, categoryCode: "oil_filter" })];
    const inv = [line({ lineId: "x", lineTotalSen: 12000, unitSen: 12000 }), line({ lineId: "y", label: "Oil filter", lineTotalSen: 8000, unitSen: 8000, categoryCode: "oil_filter" })];
    const r = reconcile(snap, inv, 20000, 20000, 0, 0);
    expect(r.deltaSen).toBe(0);
    expect(r.matches.filter((m) => m.kind === "matched")).toHaveLength(2);
    expect(r.matches.every((m) => m.kind === "matched")).toBe(true);
    expect(r.warnings).toHaveLength(0);
  });

  it("price change on same item is `changed` with signed delta", () => {
    const snap = [line({ lineId: "a", lineTotalSen: 12000 })];
    const inv = [line({ lineId: "x", lineTotalSen: 14000 })];
    const r = reconcile(snap, inv, 12000, 14000, 0, 0);
    const m = r.matches[0];
    expect(m.kind).toBe("changed");
    expect(m.deltaSen).toBe(2000);
    expect(r.deltaSen).toBe(2000);
  });

  it("approved item missing from invoice is `removed`", () => {
    const snap = [line({ lineId: "a" }), line({ lineId: "b", label: "Cabin filter", lineTotalSen: 5000, categoryCode: "cabin_filter" })];
    const inv = [line({ lineId: "x" })];
    const r = reconcile(snap, inv, 17000, 12000, 0, 0);
    const removed = r.matches.find((m) => m.kind === "removed");
    expect(removed?.snapshotLineId).toBe("b");
    expect(r.deltaSen).toBe(-5000);
  });

  it("extra invoice charge is `added` with clarification warning, no accusation", () => {
    const snap = [line({ lineId: "a" })];
    const inv = [line({ lineId: "x" }), line({ lineId: "y", label: "Coolant flush", lineTotalSen: 6000, categoryCode: "coolant" })];
    const r = reconcile(snap, inv, 12000, 18000, 0, 0);
    const added = r.matches.find((m) => m.kind === "added");
    expect(added?.invoiceLineId).toBe("y");
    expect(r.warnings.some((w) => w.includes("clarification"))).toBe(true);
    expect(r.warnings.join(" ").toLowerCase()).not.toContain("dishonest");
    expect(r.warnings.join(" ").toLowerCase()).not.toContain("overcharge");
  });

  it("duplicate invoice lines for one approved line are ambiguous", () => {
    const snap = [line({ lineId: "a" })];
    const inv = [line({ lineId: "x1" }), line({ lineId: "x2", lineTotalSen: 12000, unitSen: 12000 })];
    const r = reconcile(snap, inv, 12000, 24000, 0, 0);
    expect(r.matches.filter((m) => m.kind === "ambiguous").length).toBeGreaterThan(0);
    expect(r.matches.filter((m) => m.kind === "matched")).toHaveLength(0);
  });

  it("same identity but different brand is ambiguous, never silently matched", () => {
    const snap = [line({ lineId: "a", partBrand: "Toyota" })];
    const inv = [line({ lineId: "x", partBrand: "Bosch" })];
    const r = reconcile(snap, inv, 12000, 12000, 0, 0);
    expect(r.matches[0].kind).toBe("ambiguous");
  });

  it("part number identity takes precedence", () => {
    const snap = [line({ lineId: "a", label: "Oil filter OEM", partNumber: "90915-10003" })];
    const inv = [line({ lineId: "x", label: "Genuine filter", partNumber: "90915-10003" })];
    const r = reconcile(snap, inv, 12000, 12000, 0, 0);
    expect(r.matches[0].kind).toBe("matched");
    expect(r.matches[0].reason).toContain("Exact match");
  });

  it("quantity change is `changed`", () => {
    const snap = [line({ lineId: "a", quantity: 4, lineTotalSen: 16000, unitSen: 4000 })];
    const inv = [line({ lineId: "x", quantity: 5, lineTotalSen: 20000, unitSen: 4000 })];
    const r = reconcile(snap, inv, 16000, 20000, 0, 0);
    expect(r.matches[0].kind).toBe("changed");
  });

  it("adjustment-only difference is surfaced via warning when line diffs do not explain delta", () => {
    const snap = [line({ lineId: "a" })];
    const inv = [line({ lineId: "x", lineTotalSen: 12600, unitSen: 12600 })];
    const r = reconcile(snap, inv, 12000, 12000, 0, 600);
    // Totals: approved 12000 (12000 lines + 0 adj) vs invoice 12600 lines + 600 adj = 13200 → delta 1200
    expect(r.invoiceTotalSen).toBe(12000); // passed in by caller
    expect(r.warnings.some((w) => w.includes("adjustments"))).toBe(true);
  });

  it("signs reconcile: changed + added − removed + adjDelta = deltaSen", () => {
    const snap = [
      line({ lineId: "a", lineTotalSen: 10000 }),
      line({ lineId: "b", label: "Removed svc", lineTotalSen: 3000, categoryCode: "battery" }),
    ];
    const inv = [
      line({ lineId: "x", lineTotalSen: 11000 }), // changed +1000
      line({ lineId: "y", label: "Extra work", lineTotalSen: 2000, categoryCode: "coolant" }), // added
    ];
    const r = reconcile(snap, inv, 13000, 13000, 0, 0);
    expect(r.deltaSen).toBe(0);
    // 1000 + 2000 − 3000 + 0 = 0 ✓ no unexplained warning
    expect(r.warnings.some((w) => w.includes("do not fully explain"))).toBe(false);
  });
});
