import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { createComparison } from "@/features/verify/services/compare";
import { comparisonInputSchema } from "@/features/verify/services/compare";

export const POST = withApiErrors(async (request: NextRequest) => {
  assertTrustedOrigin(request);
  const user = await requireAuthenticatedUser();
  await enforceRateLimit("confirm", user.id);
  const input = comparisonInputSchema.parse(await request.json());
  return apiSuccess(await createComparison(input), 201);
});
