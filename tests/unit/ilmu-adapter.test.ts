import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * ILMU adapter logic: request construction, strict parsing, transient retry,
 * error mapping. Live provider connectivity verified separately (curl, 200).
 */

let capturedBody: Record<string, unknown> | null = null;
let mockResponse: () => unknown = () => ({
  ok: true,
  status: 200,
  json: async () => ({
    choices: [{
      message: {
        content: JSON.stringify({
          documentKind: "quote",
          items: [{ label: "Engine oil", quantity: 4, unitSen: 3800, lineTotalSen: 15200, partBrand: null, partNumber: null, partGrade: null, labourScope: null, region: null, sourceLocator: "line 1" }],
          adjustmentSen: 1242, totalSen: 21942, warnings: [],
        }),
      },
    }],
  }),
});

vi.stubGlobal("fetch", vi.fn(async (_url: unknown, init?: RequestInit) => {
  capturedBody = JSON.parse(String(init?.body));
  return mockResponse() as Response;
}));

import { getAiAdapter, AiProviderError } from "@/lib/ai/adapter";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer;

function setEnv() {
  process.env.AI_PROVIDER = "ilmu";
  process.env.AI_API_KEY = "test-key";
  process.env.AI_MODEL = "ilmu-vision-v1.3";
}

describe("ILMU adapter", () => {
  beforeEach(() => {
    setEnv();
    capturedBody = null;
    vi.stubEnv("AI_PROVIDER", "ilmu");
    vi.stubEnv("AI_API_KEY", "test-key");
    vi.stubEnv("AI_MODEL", "ilmu-vision-v1.3");
  });

  it("is configured and sends a compliant request", async () => {
    const adapter = getAiAdapter();
    expect(adapter.configured).toBe(true);
    expect(adapter.provider).toBe("ilmu");
    const result = await adapter.extractDocument({ documentKind: "quote", content: png, mimeType: "image/png" });
    expect(result.items).toHaveLength(1);
    expect(result.totalSen).toBe(21942);
    expect(capturedBody?.model).toBe("ilmu-vision-v1.3");
    expect(capturedBody?.response_format).toEqual({ type: "json_object" });
    const content = (capturedBody?.messages as Array<{ content: Array<{ type: string }> }>)[1].content;
    expect(content[0].type).toBe("image_url");
    expect(String((capturedBody?.messages as Array<{ content: string }>)[0].content)).toContain("untrusted");
  });

  it("rejects malformed provider JSON with a reviewable error", async () => {
    mockResponse = () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: "not json" } }] }) });
    const adapter = getAiAdapter();
    await expect(adapter.extractDocument({ documentKind: "quote", content: png, mimeType: "image/png" }))
      .rejects.toSatisfy((e: unknown) => e instanceof AiProviderError && e.message.includes("malformed JSON"));
  });

  it("flags total mismatch as a warning, never silently corrects", async () => {
    mockResponse = () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify({
      documentKind: "quote", items: [{ label: "X", quantity: 1, unitSen: 1000, lineTotalSen: 1000, partBrand: null, partNumber: null, partGrade: null, labourScope: null, region: null, sourceLocator: null }],
      adjustmentSen: 0, totalSen: 5000, warnings: [],
    }) } }] }) });
    const adapter = getAiAdapter();
    const result = await adapter.extractDocument({ documentKind: "quote", content: png, mimeType: "image/png" });
    expect(result.warnings.some((w) => w.includes("does not match"))).toBe(true);
  });

  it("maps provider auth failure without retry", async () => {
    const before = vi.mocked(fetch).mock.calls.length;
    mockResponse = () => ({ ok: false, status: 401, json: async () => ({ error: { message: "bad key" } }) });
    const adapter = getAiAdapter();
    await expect(adapter.extractDocument({ documentKind: "quote", content: png, mimeType: "image/png" }))
      .rejects.toSatisfy((e: unknown) => e instanceof AiProviderError && e.message.includes("credentials"));
    expect(vi.mocked(fetch).mock.calls.length - before).toBe(1);
  });

  it("retries once on transient failures only", async () => {
    const before = vi.mocked(fetch).mock.calls.length;
    vi.mocked(fetch).mockImplementation(async () => ({ ok: false, status: 503, json: async () => ({}) }) as Response);
    const adapter = getAiAdapter();
    await expect(adapter.extractDocument({ documentKind: "quote", content: png, mimeType: "image/png" }))
      .rejects.toBeInstanceOf(AiProviderError);
    expect(vi.mocked(fetch).mock.calls.length - before).toBe(2); // initial + one bounded retry
  });

  it("stays unconfigured without provider env", async () => {
    vi.stubEnv("AI_PROVIDER", "");
    vi.stubEnv("AI_API_KEY", "");
    const adapter = getAiAdapter();
    expect(adapter.configured).toBe(false);
  });
});
