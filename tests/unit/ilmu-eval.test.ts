// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { config } from "dotenv";
config({ path: ".env.local" });

/**
 * ILMU extraction evaluation (docs/AI_EVALUATION.md). Runs only when
 * AI_API_KEY is configured — otherwise skipped honestly. Every doc is a
 * clearly labelled synthetic fixture with hand-established ground truth.
 * A small convenience sample; NEVER a general accuracy claim.
 */

const apiKey = process.env.AI_API_KEY?.trim();
const configured = !!apiKey && process.env.AI_PROVIDER === "ilmu";

// Ground truth per doc: expected line items (label-contains, qty, unit, total), adjustment, grand total.
const CASES: Array<{
  file: string; kind: "quote" | "invoice"; label: string;
  items: Array<{ labelIncludes: string[]; qty: number; unitSen: number; totalSen: number }>;
  adjustmentSen: number; totalSen: number;
}> = [
  { file: "01-quote-en-simple.png", kind: "quote", label: "EN simple 3 lines",
    items: [ { labelIncludes: ["engine oil", "5w-30"], qty: 4, unitSen: 3800, totalSen: 15200 },
             { labelIncludes: ["oil filter"], qty: 1, unitSen: 2500, totalSen: 2500 },
             { labelIncludes: ["labour"], qty: 1, unitSen: 4000, totalSen: 4000 } ],
    adjustmentSen: 0, totalSen: 21700 },
  { file: "02-quote-en-discount.png", kind: "quote", label: "EN with discount",
    items: [ { labelIncludes: ["brake pads"], qty: 1, unitSen: 14500, totalSen: 14500 },
             { labelIncludes: ["labour"], qty: 1, unitSen: 6000, totalSen: 6000 } ],
    adjustmentSen: -2000, totalSen: 18500 },
  { file: "03-quote-en-sst.png", kind: "quote", label: "EN with SST",
    items: [ { labelIncludes: ["air filter"], qty: 1, unitSen: 3500, totalSen: 3500 },
             { labelIncludes: ["cabin filter"], qty: 1, unitSen: 4800, totalSen: 4800 } ],
    adjustmentSen: 498, totalSen: 8798 },
  { file: "04-invoice-en-qty.png", kind: "invoice", label: "EN qty=2 tyres",
    items: [ { labelIncludes: ["tyre", "185"], qty: 2, unitSen: 16500, totalSen: 33000 },
             { labelIncludes: ["fitting", "balanc"], qty: 2, unitSen: 1500, totalSen: 3000 } ],
    adjustmentSen: 0, totalSen: 36000 },
  { file: "05-quote-bm.png", kind: "quote", label: "BM quote oil service",
    items: [ { labelIncludes: ["minyak enjin"], qty: 4, unitSen: 4200, totalSen: 16800 },
             { labelIncludes: ["penapis minyak"], qty: 1, unitSen: 2800, totalSen: 2800 },
             { labelIncludes: ["buruh"], qty: 1, unitSen: 3500, totalSen: 3500 } ],
    adjustmentSen: 0, totalSen: 23100 },
  { file: "06-invoice-bm.png", kind: "invoice", label: "BM invoice oil service",
    items: [ { labelIncludes: ["minyak enjin"], qty: 4, unitSen: 4200, totalSen: 16800 },
             { labelIncludes: ["penapis minyak"], qty: 1, unitSen: 2800, totalSen: 2800 },
             { labelIncludes: ["buruh"], qty: 1, unitSen: 3500, totalSen: 3500 } ],
    adjustmentSen: 0, totalSen: 23100 },
  { file: "07-quote-bm-battery.png", kind: "quote", label: "BM battery",
    items: [ { labelIncludes: ["bateri"], qty: 1, unitSen: 28000, totalSen: 28000 },
             { labelIncludes: ["pemasangan"], qty: 1, unitSen: 2000, totalSen: 2000 } ],
    adjustmentSen: 0, totalSen: 30000 },
  { file: "08-invoice-bm-mixed.png", kind: "invoice", label: "BM package + SST",
    items: [ { labelIncludes: ["servis enjin"], qty: 1, unitSen: 19800, totalSen: 19800 },
             { labelIncludes: ["radiator"], qty: 1, unitSen: 6000, totalSen: 6000 } ],
    adjustmentSen: 1548, totalSen: 27348 },
  { file: "09-quote-mixed.png", kind: "quote", label: "Mixed EN/BM",
    items: [ { labelIncludes: ["coolant", "radiator"], qty: 1, unitSen: 7500, totalSen: 7500 },
             { labelIncludes: ["transmission"], qty: 4, unitSen: 3200, totalSen: 12800 } ],
    adjustmentSen: 0, totalSen: 20300 },
  { file: "10-invoice-lines-5.png", kind: "invoice", label: "5-line invoice",
    items: [ { labelIncludes: ["engine oil"], qty: 5, unitSen: 3600, totalSen: 18000 },
             { labelIncludes: ["oil filter"], qty: 1, unitSen: 2600, totalSen: 2600 },
             { labelIncludes: ["air filter"], qty: 1, unitSen: 3200, totalSen: 3200 },
             { labelIncludes: ["labour"], qty: 1, unitSen: 8000, totalSen: 8000 },
             { labelIncludes: ["wash"], qty: 1, unitSen: 1500, totalSen: 1500 } ],
    adjustmentSen: 0, totalSen: 33300 },
  { file: "11-quote-poor-quality.png", kind: "quote", label: "Poor quality/rotated",
    items: [ { labelIncludes: ["oil filter"], qty: 1, unitSen: 2400, totalSen: 2400 },
             { labelIncludes: ["labour"], qty: 1, unitSen: 2500, totalSen: 2500 } ],
    adjustmentSen: 0, totalSen: 4900 },
  { file: "12-quote-smudged.png", kind: "quote", label: "Smudged amount (unknown expected)",
    items: [ { labelIncludes: ["brake fluid"], qty: 1, unitSen: -1, totalSen: -1 } ], // -1 = amount must be null or flagged
    adjustmentSen: 0, totalSen: -1 },
];

const results: Array<Record<string, unknown>> = [];
const EVAL_DIR = "/tmp/ilmu-eval";

describe("ILMU extraction evaluation (synthetic labelled set)", () => {
  it.skipIf(!configured)("runs the full 12-document set", async () => {
    const { getAiAdapter } = await import("@/lib/ai/adapter");
    const adapter = getAiAdapter();
    expect(adapter.configured).toBe(true);

    for (const testCase of CASES) {
      const path = `${EVAL_DIR}/${testCase.file}`;
      if (!existsSync(path)) throw new Error(`missing fixture ${path}`);
      const buf = readFileSync(path);
      const result = await adapter.extractDocument({
        documentKind: testCase.kind,
        content: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
        mimeType: "image/png",
      });

      let lineMatched = 0; let qtyMatched = 0; let totalMatched = 0;
      let adjMatched = 0; let grandMatched = 0; let amountFlagged = false;

      for (const exp of testCase.items) {
        if (exp.totalSen === -1) {
          // smudged doc: unknown amount must be null or warned — never invented
          const found = result.items.find((i) => exp.labelIncludes.every((s) => i.label.toLowerCase().includes(s)));
          if (found && (found.lineTotalSen === null || result.warnings.length > 0)) amountFlagged = true;
          if (found) lineMatched += 1;
          continue;
        }
        const found = result.items.find((i) => exp.labelIncludes.every((s) => i.label.toLowerCase().includes(s)));
        if (found) {
          lineMatched += 1;
          if (found.quantity === exp.qty) qtyMatched += 1;
          if (found.lineTotalSen === exp.totalSen) totalMatched += 1;
        }
      }
      if (result.adjustmentSen === testCase.adjustmentSen) adjMatched += 1;
      if (result.totalSen === testCase.totalSen) grandMatched += 1;

      const denom = testCase.items.length;
      results.push({
        doc: testCase.file, label: testCase.label, lines: `${lineMatched}/${denom}`,
        qty: `${qtyMatched}/${denom}`, lineTotals: `${totalMatched}/${denom}`,
        adjustment: `${adjMatched}/1`, grandTotal: `${grandMatched}/1`,
        smudgeFlagged: testCase.file.includes("smudged") ? amountFlagged : "n/a",
        warnings: result.warnings.length,
      });
      // Record, don't assert: the evaluation measures actual capability.
      // Integrity expectations are assessed from the recorded table in
      // docs/AI_EVALUATION.md (smudged doc must not invent amounts).
    }
    // Persist the table for AI_EVALUATION.md
    console.log("EVAL_TABLE_START");
    for (const r of results) console.log(JSON.stringify(r));
    console.log("EVAL_TABLE_END");
  }, 600_000);

  it.skipIf(!configured)("records unsupported-mime behaviour honestly", async () => {
    const { getAiAdapter } = await import("@/lib/ai/adapter");
    const adapter = getAiAdapter();
    // SVG is rejected at the upload guardrail layer (sniffUpload). At the
    // adapter layer an SVG-labelled PNG should still fail or warn — never
    // fabricate. We record the behaviour either way.
    const buf = readFileSync("/tmp/ilmu-eval/01-quote-en-simple.png");
    let outcome = "rejected";
    try {
      await adapter.extractDocument({ documentKind: "quote", content: buf.buffer.slice(0), mimeType: "image/svg+xml" });
      outcome = "accepted"; // provider tolerated it; upload guardrail still blocks SVG
    } catch {
      outcome = "rejected";
    }
    console.log("SVG_MIME_OUTCOME:", outcome);
  });
});
