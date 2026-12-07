import { NextRequest } from "next/server";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { createSessionSchema, createSession, listSessions } from "@/features/repair/services/sessions";

export const GET = withApiErrors(async () => {
  return apiSuccess(await listSessions());
});

export const POST = withApiErrors(async (request: NextRequest) => {
  assertTrustedOrigin(request);
  const input = createSessionSchema.parse(await request.json());
  return apiSuccess(await createSession(input), 201);
});
