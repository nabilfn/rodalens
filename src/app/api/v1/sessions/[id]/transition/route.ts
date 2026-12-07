import { NextRequest } from "next/server";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { transitionSchema, transitionSession } from "@/features/repair/services/sessions";

type Params = { params: Promise<{ id: string }> };

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { id } = await params;
  const input = transitionSchema.parse(await request.json());
  return apiSuccess(
    await transitionSession(id, input.targetStatus, input.expectedStatus, input.closeReason ?? null),
  );
});
