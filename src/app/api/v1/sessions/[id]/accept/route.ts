import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { acceptQuoteSchema, acceptQuote } from "@/features/repair/services/sessions";

type Params = { params: Promise<{ id: string }> };

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { id } = await params;
  assertTrustedOrigin(request);
  const input = acceptQuoteSchema.parse(await request.json());
  return apiSuccess(await acceptQuote(id, input), 201);
});
