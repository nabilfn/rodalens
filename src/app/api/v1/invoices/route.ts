import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { createInvoiceDraftSchema, createInvoiceDraft } from "@/features/protect/services/invoices";

export const POST = withApiErrors(async (request: NextRequest) => {
  const input = createInvoiceDraftSchema.parse(await request.json());
  return apiSuccess(await createInvoiceDraft(input), 201);
});
