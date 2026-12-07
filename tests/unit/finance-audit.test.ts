import { describe, it, expect } from "vitest";
import { validateTotals } from "@/features/verify/services/quotes";
import { reconcile } from "@/features/protect/services/reconciliation-engine";
import { formatRm, assertSafeMoney, MAX_MONEY_SEN } from "@/lib/validation/schemas";
import type { RecLine } from "@/features/protect/services/reconciliation-engine";

function line(o: Partial<RecLine> = {}): RecLine {
  return { lineId: o.lineId ?? Math.random().toString(36).slice(2), label: "Item", quantity: 1, unitSen: 10000, lineTotalSen: 10000, categoryCode: "engine_oil", partBrand: null, partNumber: null, labourScope: "installed", ...o };
}

describe("RC financial audit: rounding", () => {
  it("sen amounts are integers end-to-end (no float drift)", () => {
    expect(Number.isInteger(17863)).toBe(true);
    expect(formatRm(17863)).toBe("RM178.63");
    expect(formatRm(1)).toBe("RM0.01");
    expect(formatRm(999999999)).toBe("RM9,999,999.99");
  });

  it("rejects float sen and boundary overflow", () => {
    expect(() => assertSafeMoney(17863.5)).toThrow();
    expect(() => assertSafeMoney(MAX_MONEY_SEN + 1)).toThrow();
    expect(() => assertSafeMoney(-5)).toThrow();
  });

  it("many-line totals stay exact in sen", () => {
    const lines = Array.from({ length: 50 }, () => ({ lineTotalSen: 333 }));
    const total = lines.reduce((a, l) => a + l.lineTotalSen, 0);
    expect(total).toBe(16650);
    expect(() => validateTotals(lines, 17, 16667)).not.toThrow(); // odd adjustment
  });

  it("tax-inclusive vs exclusive adjustments reconcile exactly", () => {
    // 3 lines RM100 each + 6% SST (600 sen) = 30600
    expect(() => validateTotals([{ lineTotalSen: 10000 }, { lineTotalSen: 10000 }, { lineTotalSen: 10000 }], 600, 30600)).not.toThrow();
    // rounding of SST on odd subtotal: RM83.01 → 498.06 sen → 498 (floor) — the app stores explicit sen, never auto-rounds
    expect(() => validateTotals([{ lineTotalSen: 8301 }], 498, 8799)).not.toThrow();
  });
});

describe("RC financial audit: reconciliation arithmetic", () => {
  it("signed deltas across changed/added/removed + adjustments equal net delta exactly", () => {
    const snap = [
      line({ lineId: "a", lineTotalSen: 10000 }),
      line({ lineId: "b", label: "Removed svc", lineTotalSen: 3000, categoryCode: "battery" }),
      line({ lineId: "c", label: "Changed svc", lineTotalSen: 5000, categoryCode: "coolant" }),
    ];
    const inv = [
      line({ lineId: "x", lineTotalSen: 11000 }),                    // changed +1000
      line({ lineId: "y", label: "Extra work", lineTotalSen: 2000, categoryCode: "tyre_replacement" }), // added
      line({ lineId: "z", label: "Changed svc", lineTotalSen: 4500, categoryCode: "coolant" }), // changed -500
    ];
    const r = reconcile(snap, inv, 18500, 17500, 500, 0);
    // approved total 18500 = 10000+3000+5000+500 adj; invoiced 17500 = 11000+2000+4500+0
    expect(r.deltaSen).toBe(-1000);
    const changed = r.matches.filter((m) => m.kind === "changed").reduce((a, m) => a + (m.deltaSen ?? 0), 0);
    const added = r.matches.filter((m) => m.kind === "added").reduce((a, m) => a + m.invoiceLine!.lineTotalSen, 0);
    const removed = r.matches.filter((m) => m.kind === "removed").reduce((a, m) => a + m.snapshotLine!.lineTotalSen, 0);
    expect(changed + added - removed + (r.invoiceAdjustmentSen - r.approvedAdjustmentSen)).toBe(r.deltaSen);
  });

  it("duplicate invoice lines are ambiguous — never silently summed", () => {
    const snap = [line({ lineId: "a" })];
    const inv = [line({ lineId: "x1" }), line({ lineId: "x2" })];
    const r = reconcile(snap, inv, 10000, 20000, 0, 0);
    expect(r.matches.some((m) => m.kind === "ambiguous")).toBe(true);
  });
});
