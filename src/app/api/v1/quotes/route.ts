import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { createQuoteDraftSchema } from "@/features/verify/services/quotes";
import { createQuoteDraft } from "@/features/verify/services/quotes";

export const POST = withApiErrors(async (request: NextRequest) => {
  const input = createQuoteDraftSchema.parse(await request.json());
  const quote = await createQuoteDraft(input);
  return apiSuccess(quote, 201);
});
