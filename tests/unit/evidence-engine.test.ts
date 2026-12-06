import { describe, it, expect } from "vitest";
import { assessLine, assessQuote, POLICY_VERSION, type EvidenceObservation, type ComparableItem } from "@/features/verify/services/evidence-engine";

const ANALYSIS_DATE = "2026-12-06";

function obs(overrides: Partial<EvidenceObservation> = {}): EvidenceObservation {
  return {
    id: overrides.id ?? Math.random().toString(36).slice(2),
    categoryCode: "engine_oil",
    amountSen: 15000,
    quantity: 1,
    scope: "installed",
    region: "klang_valley",
    observedOn: "2026-11-01",
    sourceGroup: `vendor-${Math.random().toString(36).slice(2, 8)}`,
    sourceTitle: "Consented anonymised invoice",
    sourceUrl: null,
    partBrand: null,
    partGrade: null,
    ...overrides,
  };
}

function item(overrides: Partial<ComparableItem> = {}): ComparableItem {
  return {
    lineId: "line-1",
    label: "Engine oil service",
    categoryCode: "engine_oil",
    quantity: 1,
    unitSen: 16000,
    lineTotalSen: 16000,
    partBrand: null,
    partGrade: null,
    labourScope: "installed",
    region: "klang_valley",
    ...overrides,
  };
}

function sufficientObservations(amount = 15000, count = 6, groups = 4): EvidenceObservation[] {
  return Array.from({ length: count }, (_, i) =>
    obs({
      id: `ref-${i}`,
      amountSen: amount,
      sourceGroup: `vendor-${i % groups}`,
      observedOn: i % 2 === 0 ? "2026-10-15" : "2026-11-20",
    }),
  );
}

describe("evidence engine — eligibility", () => {
  it("insufficient when fewer than 5 observations", () => {
    const r = assessLine(item(), sufficientObservations(15000, 4, 3), ANALYSIS_DATE);
    expect(r.status).toBe("insufficient_evidence");
    expect(r.observedMinSen).toBeNull();
    expect(r.count).toBe(4);
  });

  it("insufficient when fewer than 3 independent source groups (dedup by group)", () => {
    const r = assessLine(item(), sufficientObservations(15000, 8, 2), ANALYSIS_DATE);
    expect(r.status).toBe("insufficient_evidence");
    expect(r.independentSourceCount).toBe(2);
  });

  it("insufficient when observations are older than 180 days", () => {
    const r = assessLine(item(), [
      obs({ id: "old", observedOn: "2026-05-01" }),
      ...sufficientObservations(15000, 5, 3).map((o) => ({ ...o, observedOn: "2026-04-01" })),
    ], ANALYSIS_DATE);
    expect(r.status).toBe("insufficient_evidence");
  });

  it("unknown category is never benchmarked", () => {
    const r = assessLine(item({ categoryCode: "other", label: "Mystery part" }), sufficientObservations(), ANALYSIS_DATE);
    expect(r.status).toBe("insufficient_evidence");
    expect(r.comparabilityNotes.join(" ")).toContain("no known service category");
  });

  it("different installation scope is excluded, not compared", () => {
    const r = assessLine(item(), sufficientObservations().map((o) => ({ ...o, scope: "parts_only" })), ANALYSIS_DATE);
    expect(r.status).toBe("insufficient_evidence");
    expect(r.comparabilityNotes.join(" ")).toContain("different installation scope");
  });

  it("different region excluded (policy v1 exact region only)", () => {
    const r = assessLine(item(), sufficientObservations().map((o) => ({ ...o, region: "penang" })), ANALYSIS_DATE);
    expect(r.status).toBe("insufficient_evidence");
  });
});

describe("evidence engine — observed range", () => {
  it("within range when unit price between observed min and max", () => {
    // unit prices: 120,140,150,160,180,200 → min 120 max 200 median 150
    const amounts = [12000, 14000, 15000, 16000, 18000, 20000];
    const r = assessLine(
      item({ lineTotalSen: 16000, unitSen: 16000 }),
      amounts.map((a, i) => obs({ id: `r-${i}`, amountSen: a, sourceGroup: `v-${i}`, observedOn: i % 2 === 0 ? "2026-10-15" : "2026-11-20" })),
      ANALYSIS_DATE,
    );
    expect(r.status).toBe("within_observed_range");
    expect(r.observedMinSen).toBe(12000);
    expect(r.observedMaxSen).toBe(20000);
    expect(r.medianSen).toBe(15500); // even count: (15000+16000)/2
    expect(r.count).toBe(6);
    expect(r.independentSourceCount).toBe(6);
    expect(r.period).toEqual({ from: "2026-10-15", to: "2026-11-20" });
    expect(r.referenceIds).toHaveLength(6);
  });

  it("above range flagged", () => {
    const r = assessLine(item({ lineTotalSen: 30000, unitSen: 30000 }), sufficientObservations(15000), ANALYSIS_DATE);
    expect(r.status).toBe("above_observed_range");
  });

  it("below range flagged", () => {
    const r = assessLine(item({ lineTotalSen: 5000, unitSen: 5000 }), sufficientObservations(15000), ANALYSIS_DATE);
    expect(r.status).toBe("below_observed_range");
  });

  it("normalises quantity: quote 4L at RM160 total vs per-litre references", () => {
    const refs = sufficientObservations(4000, 6, 4); // 4 sen per unit? no: 4000 sen per 1 unit
    // references quantity 1 amount 4000 → unit 4000 sen
    const r = assessLine(
      item({ quantity: 4, lineTotalSen: 16000, unitSen: 4000 }),
      refs.map((o) => ({ ...o, amountSen: 4000, quantity: 1 })),
      ANALYSIS_DATE,
    );
    expect(r.status).toBe("within_observed_range");
    expect(r.observedMinSen).toBe(4000);
  });

  it("median is contextual average for even counts", () => {
    const amounts = [10000, 12000, 14000, 16000, 18000, 20000];
    const r = assessLine(
      item({ lineTotalSen: 14000, unitSen: 14000 }),
      amounts.map((a, i) => obs({ id: `r-${i}`, amountSen: a, sourceGroup: `v-${i}`, observedOn: i % 2 === 0 ? "2026-10-15" : "2026-11-20" })),
      ANALYSIS_DATE,
    );
    expect(r.medianSen).toBe(15000); // (14000+16000)/2
  });
});

describe("evidence engine — integrity", () => {
  it("policy version reported", () => {
    expect(POLICY_VERSION).toBe("v1");
  });

  it("no fabricated range on insufficient evidence", () => {
    const r = assessLine(item(), [obs()], ANALYSIS_DATE);
    expect(r.observedMinSen).toBeNull();
    expect(r.observedMaxSen).toBeNull();
    expect(r.medianSen).toBeNull();
    expect(r.warnings.join(" ")).toContain("Insufficient comparable evidence");
  });

  it("assessQuote maps every line", () => {
    const results = assessQuote(
      [item({ lineId: "a" }), item({ lineId: "b", categoryCode: "other" })],
      sufficientObservations(),
      ANALYSIS_DATE,
    );
    expect(results.map((r) => r.lineId)).toEqual(["a", "b"]);
  });
});
