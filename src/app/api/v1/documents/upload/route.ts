import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors, ApiError } from "@/lib/api/envelope";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { uploadVaultDocument } from "@/features/garage/services/vault";

const KINDS = ["quote", "invoice", "service_receipt"];

export const POST = withApiErrors(async (request: NextRequest) => {
  assertTrustedOrigin(request);
  const user = await requireAuthenticatedUser();
  await enforceRateLimit("upload", user.id);
  const form = await request.formData();
  const file = form.get("file");
  const vehicleId = String(form.get("vehicleId") ?? "");
  const kind = String(form.get("kind") ?? "");
  if (!(file instanceof File)) throw new ApiError("VALIDATION_ERROR", "A file is required.", { file: "required" });
  if (!KINDS.includes(kind)) throw new ApiError("VALIDATION_ERROR", "Invalid document kind.", { kind: "invalid" });
  if (!vehicleId) throw new ApiError("VALIDATION_ERROR", "vehicleId is required.", { vehicleId: "required" });
  const result = await uploadVaultDocument(vehicleId, file, kind as "quote" | "invoice" | "service_receipt");
  return apiSuccess(result, 201);
});
