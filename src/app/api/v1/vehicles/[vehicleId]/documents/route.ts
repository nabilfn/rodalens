import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors, ApiError } from "@/lib/api/envelope";
import { uploadDocument } from "@/features/verify/services/quotes";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import type { DocumentKind } from "@/lib/ai/adapter";

type Params = { params: Promise<{ vehicleId: string }> };

const ALLOWED_KINDS: DocumentKind[] = ["quote", "invoice", "service_receipt"];

/**
 * Multipart upload. Guardrails (size/MIME/magic bytes/consent) enforced in
 * the service; this handler only parses the form and forwards. Rate limiting
 * lands in Phase 6 before any AI-backed flow is publicly exposed.
 */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { vehicleId } = await params;
  assertTrustedOrigin(request);
  const user = await requireAuthenticatedUser();
  await enforceRateLimit("upload", user.id);
  const form = await request.formData();
  const file = form.get("file");
  const kind = String(form.get("kind") ?? "");
  const consent = String(form.get("consent") ?? "") === "true";

  if (!(file instanceof File)) {
    throw new ApiError("VALIDATION_ERROR", "A file is required.", { file: "required" });
  }
  if (!ALLOWED_KINDS.includes(kind as DocumentKind)) {
    throw new ApiError("VALIDATION_ERROR", "kind must be quote, invoice or service_receipt.", { kind: "invalid" });
  }

  const result = await uploadDocument(vehicleId, file, kind as DocumentKind, consent);
  return apiSuccess(result, 201);
});
