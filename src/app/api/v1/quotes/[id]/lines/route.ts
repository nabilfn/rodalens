import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { listQuoteLines } from "@/features/verify/services/quotes";

type Params = { params: Promise<{ id: string }> };

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { id } = await params;
  return apiSuccess(await listQuoteLines(id));
});
