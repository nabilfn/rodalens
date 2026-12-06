import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { reconcileInvoice } from "@/features/protect/services/invoices";

type Params = { params: Promise<{ id: string }> };

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { id: sessionId } = await params;
  const body = (await request.json()) as { invoiceId?: string };
  if (!body.invoiceId) {
    return apiSuccess(await reconcileInvoice(sessionId, ""));
  }
  return apiSuccess(await reconcileInvoice(sessionId, body.invoiceId));
});
