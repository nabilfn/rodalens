import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * Origin/CSRF checks (step 3 of live-integration plan). The rate limiter's
 * Postgres function cannot run without a live DB; its logic is exercised at
 * the SQL level on staging (checklist item). Here we test the origin gate,
 * which is pure header logic.
 */

// Minimal NextRequest-like harness
function makeRequest(headers: Record<string, string>, url = "https://app.example.com/api/v1/quotes"): NextRequestLike {
  return {
    headers: new Headers(headers),
    url,
  } as never;
}
type NextRequestLike = { headers: Headers; url: string };

vi.mock("next/server", () => ({
  NextRequest: class {},
  NextResponse: { json: () => new Response() },
}));

import { assertTrustedOrigin } from "@/lib/api/origin";

const OLD_ENV = process.env;
beforeEach(() => {
  process.env = { ...OLD_ENV, APP_URL: "https://app.example.com" };
});
afterEach(() => {
  process.env = OLD_ENV;
});

describe("assertTrustedOrigin", () => {
  it("allows same-origin fetch metadata", () => {
    const req = makeRequest({ "sec-fetch-site": "same-origin" });
    expect(() => assertTrustedOrigin(req as never)).not.toThrow();
  });

  it("allows non-browser clients (no fetch metadata, no origin)", () => {
    const req = makeRequest({});
    expect(() => assertTrustedOrigin(req as never)).not.toThrow();
  });

  it("rejects cross-site fetch metadata", () => {
    const req = makeRequest({ "sec-fetch-site": "cross-site", origin: "https://evil.example" });
    expect(() => assertTrustedOrigin(req as never)).toThrow(/Cross-site/);
  });

  it("rejects unrecognised origin even without fetch metadata", () => {
    const req = makeRequest({ origin: "https://evil.example" });
    expect(() => assertTrustedOrigin(req as never)).toThrow(/not trusted/);
  });

  it("allows origin matching APP_URL host", () => {
    const req = makeRequest({ origin: "https://app.example.com" });
    expect(() => assertTrustedOrigin(req as never)).not.toThrow();
  });

  it("allows origin matching the request host (same host different scheme/port dev)", () => {
    const req = makeRequest(
      { origin: "http://localhost:3000", host: "localhost:3000" },
      "http://localhost:3000/api/v1/quotes",
    );
    expect(() => assertTrustedOrigin(req as never)).not.toThrow();
  });

  it("rejects lookalike origin", () => {
    const req = makeRequest({ origin: "https://app.example.com.evil.io", "sec-fetch-site": "same-site" });
    // same-site passes metadata check, but origin host must match when present
    expect(() => assertTrustedOrigin(req as never)).toThrow(/not trusted/);
  });
});
