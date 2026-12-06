import { describe, it, expect } from "vitest";
import { validateTotals } from "@/features/verify/services/quotes";
import { ApiError } from "@/lib/api/envelope";

describe("quote totals reconciliation (acceptance V1)", () => {
  it("accepts when sum(lines)+adjustment equals total", () => {
    expect(() => validateTotals([{ lineTotalSen: 12000 }, { lineTotalSen: 8000 }], 500, 20500)).not.toThrow();
  });

  it("accepts negative adjustment (discount)", () => {
    expect(() => validateTotals([{ lineTotalSen: 20000 }], -1500, 18500)).not.toThrow();
  });

  it("rejects mismatched totals with expected value in fields", () => {
    try {
      validateTotals([{ lineTotalSen: 12000 }], 0, 99999);
      expect.fail("should have thrown");
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError);
      const err = e as ApiError;
      expect(err.code).toBe("UNPROCESSABLE");
      expect(err.message).toContain("do not reconcile");
      expect(err.fields?.totalSen).toContain("expected 12000");
    }
  });

  it("rejects zero/negative line totals at schema level elsewhere; zero total with zero lines+adj passes arithmetically", () => {
    expect(() => validateTotals([], 0, 0)).not.toThrow();
  });
});
