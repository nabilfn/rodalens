import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors, ApiError } from "@/lib/api/envelope";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { askRodaLens } from "@/features/ask/services/ask";
import { z } from "zod";

const askSchema = z.object({
  vehicleId: z.string().uuid(),
  question: z.string().trim().min(1).max(500),
}).strict();

export const POST = withApiErrors(async (request: NextRequest) => {
  assertTrustedOrigin(request);
  const user = await requireAuthenticatedUser();
  await enforceRateLimit("extract", user.id); // AI spend bucket
  const parsed = askSchema.safeParse(await request.json());
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", "Invalid ask request.");
  return apiSuccess(await askRodaLens(parsed.data.vehicleId, parsed.data.question));
});
