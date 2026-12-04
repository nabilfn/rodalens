import { describe, it, expect } from "vitest";
import { createVehicleSchema, updateVehicleSchema, validateUpload, sniffUpload, formatRm, assertSafeMoney } from "@/lib/validation/schemas";

describe("createVehicleSchema", () => {
  it("accepts a valid vehicle", () => {
    const parsed = createVehicleSchema.parse({
      make: "Perodua", model: "Myvi", variant: "1.5 AV", year: 2019, plate: null,
    });
    expect(parsed.make).toBe("Perodua");
  });

  it("rejects missing make and out-of-range year", () => {
    expect(() => createVehicleSchema.parse({ model: "Myvi", year: 2019 })).toThrow();
    expect(() => createVehicleSchema.parse({ make: "X", model: "Y", year: 1900 })).toThrow();
    expect(() => createVehicleSchema.parse({ make: "X", model: "Y", year: 2099 })).toThrow();
  });

  it("rejects unknown extra fields at the boundary", () => {
    expect(() =>
      createVehicleSchema.parse({
        make: "Perodua", model: "Myvi", year: 2019, ownerId: "999",
      }),
    ).toThrow();
  });
});

describe("updateVehicleSchema", () => {
  it("allows partial updates", () => {
    expect(updateVehicleSchema.parse({}).make).toBeUndefined();
    expect(updateVehicleSchema.parse({ year: 2020 }).year).toBe(2020);
  });
});

describe("upload guardrails", () => {
  it("accepts allowed mime types within size cap", () => {
    expect(validateUpload({ size: 1024, type: "image/jpeg" })).toEqual({ ok: true });
    expect(validateUpload({ size: 5 * 1024 * 1024, type: "application/pdf" })).toEqual({ ok: true });
  });

  it("rejects oversize, empty and disallowed types", () => {
    expect(validateUpload({ size: 11 * 1024 * 1024, type: "image/png" }).ok).toBe(false);
    expect(validateUpload({ size: 0, type: "image/png" }).ok).toBe(false);
    expect(validateUpload({ size: 100, type: "image/svg+xml" }).ok).toBe(false);
    expect(validateUpload({ size: 100, type: "text/html" }).ok).toBe(false);
    expect(validateUpload({ size: 100, type: "application/x-msdownload" }).ok).toBe(false);
  });
});

describe("sniffUpload magic bytes", () => {
  it("accepts a real JPEG/PNG/PDF header", async () => {
    expect((await sniffUpload(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])]))).ok).toBe(true);
    expect((await sniffUpload(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])]))).ok).toBe(true);
    expect((await sniffUpload(new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])]))).ok).toBe(true);
    expect((await sniffUpload(new Blob([new Uint8Array([0x52, 0x49, 0x46, 0x46, 0,0,0,0, 0x57, 0x45, 0x42, 0x50])]))).ok).toBe(true);
  });

  it("rejects HTML or executable content regardless of claimed type", async () => {
    const html = new Blob(['<html><script>alert(1)</script></html>'], { type: "image/jpeg" });
    expect((await sniffUpload(html)).ok).toBe(false);
    const exe = new Blob([new Uint8Array([0x4d, 0x5a, 0x90, 0x00])], { type: "image/png" });
    expect((await sniffUpload(exe)).ok).toBe(false);
  });
});

describe("money helpers (integer sen)", () => {
  it("formats RM correctly", () => {
    expect(formatRm(12345)).toBe("RM123.45");
    expect(formatRm(100)).toBe("RM1.00");
    expect(formatRm(-250)).toBe("-RM2.50");
  });

  it("rejects non-integer or out-of-bounds sen", () => {
    expect(() => assertSafeMoney(10.5)).toThrow();
    expect(() => assertSafeMoney(-1)).toThrow();
    expect(() => assertSafeMoney(3_000_000_000)).toThrow();
    expect(assertSafeMoney(0)).toBeUndefined();
  });
});
