import { describe, it, expect } from "vitest";
import { ApiError, apiFailure } from "@/lib/api/envelope";

describe("API envelope", () => {
  function shape(error: unknown) {
    const res = apiFailure(error, "req-1");
    return { status: res.status, body: undefined };
  }

  it("maps ApiError to the documented status codes", async () => {
    const res = apiFailure(new ApiError("NOT_FOUND", "Vehicle not found."), "req-1");
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body).toEqual({
      error: { code: "NOT_FOUND", message: "Vehicle not found.", requestId: "req-1", fields: {} },
    });
  });

  it("never leaks internal error details", async () => {
    const res = apiFailure(new Error("psql: sensitive connection string failed"), "req-2");
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(body)).not.toContain("psql");
    expect(JSON.stringify(body)).not.toContain("connection string");
  });

  it("maps validation errors to 400 with field detail", async () => {
    const { z } = await import("zod");
    const result = z.object({ year: z.number().int() }).safeParse({ year: "x" });
    if (result.success) throw new Error("expected failure");
    const res = apiFailure(result.error, "req-3");
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.fields.year).toBeTruthy();
  });

  it("sets no-store caching on private API responses", () => {
    const res = apiFailure(new ApiError("UNAUTHORIZED", "Authentication required."));
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(shape(new Error("x")).status).toBe(500);
  });
});
