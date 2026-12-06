import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { getSession } from "@/features/repair/services/sessions";

type Params = { params: Promise<{ id: string }> };

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { id } = await params;
  return apiSuccess(await getSession(id));
});
