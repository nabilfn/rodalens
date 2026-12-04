import { describe, it, expect } from "vitest";
import { AiUnavailableError, getAiAdapter, extractionResultSchema } from "@/lib/ai/adapter";

describe("AI adapter (foundation)", () => {
  it("reports unconfigured without a provider key and never fabricates output", () => {
    delete process.env.AI_PROVIDER;
    delete process.env.AI_API_KEY;
    const adapter = getAiAdapter();
    expect(adapter.configured).toBe(false);
    expect(adapter.extractDocument({ documentKind: "quote", content: new ArrayBuffer(0), mimeType: "image/jpeg" }))
      .rejects.toBeInstanceOf(AiUnavailableError);
  });

  it("validates extraction output strictly", () => {
    const valid = {
      documentKind: "quote",
      items: [{ label: "Engine oil", quantity: 1, unitSen: 12000, lineTotalSen: 12000, partBrand: null, partNumber: null, partGrade: null, labourScope: null, region: null, sourceLocator: "page 1" }],
      adjustmentSen: 0,
      totalSen: 12000,
      warnings: [],
    };
    expect(extractionResultSchema.safeParse(valid).success).toBe(true);
    // negative money rejected
    expect(extractionResultSchema.safeParse({ ...valid, totalSen: -1 }).success).toBe(false);
    // over 50 lines rejected
    const many = Array.from({ length: 51 }, () => valid.items[0]);
    expect(extractionResultSchema.safeParse({ ...valid, items: many }).success).toBe(false);
  });
});
