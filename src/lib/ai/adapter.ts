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
}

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
}

export function getAiAdapter(): AiAdapter {
  const provider = process.env.AI_PROVIDER;
  const key = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  // Provider wiring requires owner selection + credentials (LIVE_INTEGRATION
  // plan step 4). Until then every request reports honestly as unavailable;
  // manual entry remains the working path. No fabricated extractions.
  if (!provider || !key) {
    return new UnconfiguredAiAdapter();
  }
  // Supported providers are wired in providers/<name>.ts once the owner
  // selects one. Unknown values fail closed rather than guessing.
  return new UnconfiguredAiAdapter();
}
