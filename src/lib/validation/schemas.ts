import { z } from "zod";

/** Shared item schema per INTEGRATION_CONTRACT Item DTO (camelCase at API). */
export const itemSchema = z.object({
  id: z.string().uuid(),
  label: z.string().min(1).max(200),
  categoryCode: z.string().max(50).nullable(),
  quantity: z.number().positive(),
  unitSen: z.number().int().nonnegative().nullable(),
  lineTotalSen: z.number().int().nonnegative(),
  partBrand: z.string().max(100).nullable(),
  partNumber: z.string().max(100).nullable(),
  partGrade: z.string().max(50).nullable(),
  labourScope: z.string().max(50).nullable(),
  region: z.string().max(50).nullable(),
  sourceLocator: z.string().max(300).nullable(),
});

export const KNOWN_CATEGORY_CODES = [
  "engine_oil",
  "oil_filter",
  "air_filter",
  "cabin_filter",
  "transmission_fluid",
  "brake_pad_front",
  "brake_pad_rear",
  "brake_fluid",
  "coolant",
  "tyre_rotation",
  "tyre_replacement",
  "battery",
  "labour",
  "other",
] as const;

export const categoryCodeSchema = z.enum(KNOWN_CATEGORY_CODES);

// ---------------------------------------------------------------------------
// Vehicle (foundation smoke path)
// ---------------------------------------------------------------------------

export const createVehicleSchema = z
  .object({
    make: z.string().trim().min(1).max(50),
    model: z.string().trim().min(1).max(80),
    variant: z.string().trim().max(80).nullable().optional(),
    year: z.number().int().min(1950).max(new Date().getFullYear() + 1),
    plate: z.string().trim().max(15).nullable().optional(),
  })
  .strict(); // reject unknown/extra fields at sensitive boundaries
export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;

export const updateVehicleSchema = createVehicleSchema
  .partial()
  .extend({ archivedAt: z.coerce.date().nullable().optional() });
export type UpdateVehicleInput = z.infer<typeof updateVehicleSchema>;

export const vehicleDtoSchema = z.object({
  id: z.string().uuid(),
  ownerId: z.string().uuid(),
  make: z.string(),
  model: z.string(),
  variant: z.string().nullable(),
  year: z.number().int(),
  plate: z.string().nullable(),
  archivedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type VehicleDto = z.infer<typeof vehicleDtoSchema>;

// ---------------------------------------------------------------------------
// Documents / uploads (guardrails; storage wiring owned by later modules)
// ---------------------------------------------------------------------------

export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB pilot cap
export const MAX_LINES_PER_DOCUMENT = 50;

export function validateUpload(file: {
  size: number;
  type: string;
}): { ok: true } | { ok: false; reason: string } {
  if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, reason: `Unsupported file type: ${file.type || "unknown"}` };
  }
  if (file.size <= 0) {
    return { ok: false, reason: "Empty file" };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, reason: "File exceeds the 10 MB limit" };
  }
  return { ok: true };
}

/** Reject executable/HTML/SVG masquerading by magic bytes, not just MIME. */
export async function sniffUpload(file: Blob): Promise<{ ok: true } | { ok: false; reason: string }> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const startsWith = (sig: number[]) => sig.every((b, i) => head[i] === b);

  if (startsWith([0x25, 0x50, 0x44, 0x46])) return { ok: true }; // %PDF
  if (startsWith([0xff, 0xd8, 0xff])) return { ok: true }; // JPEG
  if (startsWith([0x89, 0x50, 0x4e, 0x47])) return { ok: true }; // PNG
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50) {
    return { ok: true }; // WEBP (RIFF....WEBP)
  }

  return { ok: false, reason: "File content does not match an allowed type" };
}

// ---------------------------------------------------------------------------
// Money helpers (integer sen only)
// ---------------------------------------------------------------------------

export const MAX_MONEY_SEN = 2_000_000_000; // RM20,000,000.00 API bound

export function assertSafeMoney(sen: number, field = "amount"): void {
  if (!Number.isInteger(sen) || sen < 0 || sen > MAX_MONEY_SEN) {
    throw new RangeError(`${field} must be a nonnegative integer sen within bounds`);
  }
}

export function formatRm(sen: number): string {
  const negative = sen < 0;
  const abs = Math.abs(sen);
  const ringgit = Math.floor(abs / 100);
  const senPart = String(abs % 100).padStart(2, "0");
  return `${negative ? "-" : ""}RM${ringgit.toLocaleString("en-MY")}.${senPart}`;
}
