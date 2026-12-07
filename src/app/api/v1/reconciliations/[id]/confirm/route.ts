import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { confirmReconciliationSchema, confirmReconciliationByReconciliationId } from "@/features/protect/services/invoices";

type Params = { params: Promise<{ id: string }> };

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { id } = await params;
  assertTrustedOrigin(request);
  const input = confirmReconciliationSchema.parse(await request.json());
  // The reconciliation id identifies the review; its session is resolved inside.
  return apiSuccess(await confirmReconciliationByReconciliationId(id, input));
});
