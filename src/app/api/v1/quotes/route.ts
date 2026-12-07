import { NextRequest } from "next/server";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { createQuoteDraftSchema } from "@/features/verify/services/quotes";
import { createQuoteDraft } from "@/features/verify/services/quotes";

export const POST = withApiErrors(async (request: NextRequest) => {
  assertTrustedOrigin(request);
  const user = await requireAuthenticatedUser();
  await enforceRateLimit("confirm", user.id);
  const input = createQuoteDraftSchema.parse(await request.json());
  const quote = await createQuoteDraft(input);
  return apiSuccess(quote, 201);
});
