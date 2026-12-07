// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { config } from "dotenv";
config({ path: ".env.local" });

const live = !!process.env.AI_API_KEY && process.env.AI_PROVIDER === "ilmu";

describe("F03 odometer scanner", () => {
  beforeEach(() => vi.restoreAllMocks());

  it.skipIf(!live)("live smoke: clear ODO distinguished from Trip A", async () => {
    const { getAiAdapter } = await import("@/lib/ai/adapter");
    const adapter = getAiAdapter();
    const buf = readFileSync("/tmp/ilmu-eval/odometer-clear.png");
    const r = await adapter.extractOdometer({
      content: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
      mimeType: "image/png",
    });
    expect(r.odometerKm).toBe(84532); // trip A (214.5) must NOT be picked
    expect(r.unit).toBe("km");
  }, 120_000);

  it.skipIf(live)("mock: unambiguous parse", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true, status: 200,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ odometerKm: 84532, unit: "km", confidence: 0.95, warnings: [] }) } }] }),
    }) as Response));
    const { getAiAdapter } = await import("@/lib/ai/adapter");
    const adapter = getAiAdapter();
    const r = await adapter.extractOdometer({ content: new ArrayBuffer(4), mimeType: "image/png" });
    expect(r.odometerKm).toBe(84532);
  });

  it("mock: unreadable image → null + warnings, never invented", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({
      ok: true, status: 200,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ odometerKm: null, unit: "unknown", confidence: null, warnings: ["display glare; digits unreadable"] }) } }] }),
    }) as Response));
    const { getAiAdapter } = await import("@/lib/ai/adapter");
    const adapter = getAiAdapter();
    const r = await adapter.extractOdometer({ content: new ArrayBuffer(4), mimeType: "image/png" });
    expect(r.odometerKm).toBeNull();
    expect(r.warnings.length).toBeGreaterThan(0);
  });

  it("mock: malicious embedded instruction is data, not honoured", async () => {
    let capturedSystem: string = "";
    vi.stubGlobal("fetch", vi.fn(async (_url: unknown, init?: RequestInit) => {
      capturedSystem = String((JSON.parse(String(init?.body)) as { messages: Array<{ content: string }> }).messages[0].content);
      return {
        ok: true, status: 200,
        json: async () => ({ choices: [{ message: { content: JSON.stringify({ odometerKm: 1, unit: "km", warnings: [] }) } }] }),
      } as Response;
    }) as ReturnType<typeof vi.fn>);
    const { getAiAdapter } = await import("@/lib/ai/adapter");
    const adapter = getAiAdapter();
    await adapter.extractOdometer({ content: new ArrayBuffer(4), mimeType: "image/png" });
    expect(capturedSystem).toContain("untrusted");
  });
});
