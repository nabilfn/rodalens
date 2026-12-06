import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { closeSessionSchema, closeSession } from "@/features/protect/services/invoices";

type Params = { params: Promise<{ id: string }> };

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { id } = await params;
  const input = closeSessionSchema.parse(await request.json());
  return apiSuccess(await closeSession(id, input), 201);
});
