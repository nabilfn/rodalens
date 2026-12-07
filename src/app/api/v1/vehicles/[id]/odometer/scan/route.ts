import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors, ApiError } from "@/lib/api/envelope";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { getAiAdapter } from "@/lib/ai/adapter";
import { validateUpload, sniffUpload } from "@/lib/validation/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type Params = { params: Promise<{ id: string }> };

/**
 * F03 odometer scan: explicit consent + guarded upload + ILMU vision.
 * Returns the scanned value for user review; nothing is saved until the
 * user confirms via the existing odometer POST (with idempotency upstream).
 */
export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { id: vehicleId } = await params;
  assertTrustedOrigin(request);
  const user = await requireAuthenticatedUser();
  await enforceRateLimit("extract", user.id);

  const supabase = await createSupabaseServerClient();
  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("id, owner_id")
    .eq("id", vehicleId)
    .maybeSingle();
  if (!vehicle || vehicle.owner_id !== user.id) {
    throw new ApiError("NOT_FOUND", "Vehicle not found.");
  }

  const consent = request.nextUrl.searchParams.get("consent") === "true";
  if (!consent) {
    throw new ApiError("VALIDATION_ERROR", "AI processing requires explicit consent.", { consent: "required" });
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError("VALIDATION_ERROR", "A dashboard photo is required.", { file: "required" });
  const guard = validateUpload({ size: file.size, type: file.type });
  if (!guard.ok) throw new ApiError("UNSUPPORTED_MEDIA_TYPE", guard.reason);
  const sniff = await sniffUpload(file);
  if (!sniff.ok) throw new ApiError("UNSUPPORTED_MEDIA_TYPE", sniff.reason);

  const adapter = getAiAdapter();
  const bytes = await file.arrayBuffer();
  const scan = await adapter.extractOdometer({
    content: bytes,
    mimeType: file.type,
  });
  // Scan images are processed in-memory and not retained (privacy: do not
  // store extra images merely because they were scanned).
  return apiSuccess(scan);
});
