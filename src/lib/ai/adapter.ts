import { z } from "zod";
import { MAX_LINES_PER_DOCUMENT } from "@/lib/validation/schemas";

/**
 * Server-only AI provider abstraction (SYSTEM_ARCHITECTURE: no AI calls from
 * the browser, provider-neutral adapter). The foundation ships the interface
 * plus the extraction output schema; real providers are wired by Verify
 * (member 2) after access review. Without configuration the adapter reports
 * itself unavailable — callers must surface that safely and offer manual
 * input. Never silently substitute invented analyses.
 */

import { IlmuAiAdapter } from "@/lib/ai/providers/ilmu";

export type DocumentKind = "quote" | "invoice" | "service_receipt";

export const extractedItemSchema = z.object({
  label: z.string().min(1).max(200),
  quantity: z.number().positive(),
  unitSen: z.number().int().nonnegative().nullable(),
  lineTotalSen: z.number().int().nonnegative().nullable(),
  partBrand: z.string().max(100).nullable(),
  partNumber: z.string().max(100).nullable(),
  partGrade: z.string().max(50).nullable(),
  labourScope: z.string().max(50).nullable(),
  region: z.string().max(50).nullable(),
  sourceLocator: z.string().max(300).nullable(),
  confidence: z.number().min(0).max(1).nullable().optional(),
});

export const extractionResultSchema = z.object({
  documentKind: z.enum(["quote", "invoice", "service_receipt"]),
  items: z.array(extractedItemSchema).max(MAX_LINES_PER_DOCUMENT),
  adjustmentSen: z.number().int(),
  totalSen: z.number().int().nonnegative().nullable(),
  warnings: z.array(z.string().max(300)),
});
export type ExtractionResult = z.infer<typeof extractionResultSchema>;

export interface ExtractionRequest {
  documentKind: DocumentKind;
  /** Server-only bytes of the validated private document. */
  content: ArrayBuffer;
  mimeType: string;
}

export interface AiAdapter {
  readonly provider: string;
  readonly configured: boolean;
  /** Strict, validated extraction; throws AiUnavailableError when unconfigured. */
  extractDocument(request: ExtractionRequest): Promise<ExtractionResult>;
  /**
   * F03: extract total odometer from a dashboard photo. Distinguishes ODO
   * from Trip A/B; returns null when unreadable — never invents a reading.
   */
  extractOdometer(request: { content: ArrayBuffer; mimeType: string }): Promise<OdometerScanResult>;
  /**
   * F07: grounded vehicle-aware answer. Context is assembled server-side from
   * the owner's own records; the model may only use supplied context and must
   * answer in the requested language. Non-streaming single turn.
   */
  answerQuestion(request: AskRequest): Promise<AskResult>;
}

export interface AskRequest {
  question: string;          // user question, max 500 chars, validated upstream
  context: string;           // server-assembled grounded context (structured text)
  language: "en" | "bm" | "mixed";
}

export const askResultSchema = z.object({
  answer: z.string().min(1).max(2000),
  sourceIds: z.array(z.string().max(64)).max(10),
});
export type AskResult = z.infer<typeof askResultSchema>;

export const odometerScanSchema = z.object({
  odometerKm: z.number().int().min(0).max(3_000_000).nullable(),
  unit: z.enum(["km", "miles", "unknown"]),
  confidence: z.number().min(0).max(1).nullable().optional(),
  warnings: z.array(z.string().max(200)).max(5),
});
export type OdometerScanResult = z.infer<typeof odometerScanSchema>;

export class AiUnavailableError extends Error {
  constructor(reason: string) {
    super(`AI extraction unavailable: ${reason}`);
    this.name = "AiUnavailableError";
  }
}

export class AiProviderError extends Error {
  constructor(message: string) {
    super(`AI extraction failed: ${message}`);
    this.name = "AiProviderError";
  }
}

/**
 * Foundation adapter: no provider key configured. Exists so automated tests
 * and routes have a deterministic, honest failure path — reports unconfigured
 * status instead of fabricating output.
 */
export class UnconfiguredAiAdapter implements AiAdapter {
  readonly provider = "none";
  readonly configured = false;

  async extractDocument(): Promise<ExtractionResult> {
    throw new AiUnavailableError(
      "no AI provider is configured. Use manual entry; document analysis is disabled.",
    );
  }

  async extractOdometer(): Promise<OdometerScanResult> {
    throw new AiUnavailableError("no AI provider is configured. Enter the odometer manually.");
  }

  async answerQuestion(): Promise<AskResult> {
    throw new AiUnavailableError("no AI provider is configured. Ask is unavailable right now.");
  }
}

export function getAiAdapter(): AiAdapter {
  const provider = process.env.AI_PROVIDER?.trim().toLowerCase();
  const key = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (!provider || !key) {
    return new UnconfiguredAiAdapter();
  }
  // Selected provider: ILMU (https://docs.ilmu.ai), wired by the owner.
  // Unknown values fail closed rather than guessing.
  if (provider === "ilmu") {
    return new IlmuAiAdapter(key, model ?? "ilmu-vision-v1.3");
  }
  return new UnconfiguredAiAdapter();
}
