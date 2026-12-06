import { z } from "zod";

/**
 * Shared DTO contracts per docs/INTEGRATION_CONTRACT.md (camelCase at API).
 * Money is integer sen; quantity decimals allowed; unit prices only compared
 * for like units; exact line totals maintained.
 */

export type Id = string;
export type MoneySen = number; // integer, nonnegative, safe bounded

export const itemSchema = z.object({
  id: z.string().uuid(),
  label: z.string().trim().min(1).max(200),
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
export type Item = z.infer<typeof itemSchema>;

export const quoteDtoSchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string().uuid(),
  vehicleId: z.string().uuid(),
  version: z.number().int().min(1),
  state: z.enum(["draft", "confirmed", "superseded"]),
  lines: z.array(itemSchema).max(50),
  adjustmentSen: z.number().int(),
  totalSen: z.number().int().nonnegative(),
  currency: z.literal("MYR"),
  source: z.enum(["manual", "extracted"]),
  createdAt: z.string(),
});
export type QuoteDto = z.infer<typeof quoteDtoSchema>;

export const sessionStatusSchema = z.enum([
  "draft", "quoted", "approved", "in_progress",
  "work_completed", "reconciled", "closed", "cancelled",
]);
export type SessionStatus = z.infer<typeof sessionStatusSchema>;

export const sessionDtoSchema = z.object({
  id: z.string().uuid(),
  vehicleId: z.string().uuid(),
  status: sessionStatusSchema,
  title: z.string(),
  workshopLabel: z.string().nullable(),
  activeQuoteId: z.string().uuid().nullable(),
  acceptedQuoteId: z.string().uuid().nullable(),
  acceptedSnapshotId: z.string().uuid().nullable(),
  closeReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type SessionDto = z.infer<typeof sessionDtoSchema>;

export const analysisItemSchema = z.object({
  lineId: z.string().uuid(),
  categoryCode: z.string().nullable(),
  status: z.enum([
    "below_observed_range",
    "within_observed_range",
    "above_observed_range",
    "insufficient_evidence",
  ]),
  observedMinSen: z.number().int().nonnegative().nullable(),
  observedMaxSen: z.number().int().nonnegative().nullable(),
  medianSen: z.number().int().nonnegative().nullable(),
  count: z.number().int().nonnegative(),
  independentSourceCount: z.number().int().nonnegative(),
  referenceIds: z.array(z.string()),
  comparabilityNotes: z.array(z.string()),
  period: z.object({ from: z.string(), to: z.string() }).nullable(),
  warnings: z.array(z.string()),
});
export type AnalysisItem = z.infer<typeof analysisItemSchema>;

export const quoteAnalysisDtoSchema = z.object({
  quoteId: z.string().uuid(),
  policyVersion: z.string(),
  generatedAt: z.string(),
  items: z.array(analysisItemSchema),
  summary: z.string(),
  questions: z.array(z.string()),
  limitations: z.array(z.string()),
});
export type QuoteAnalysisDto = z.infer<typeof quoteAnalysisDtoSchema>;
