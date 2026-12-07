import { NextRequest } from "next/server";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { createInvoiceDraftSchema, createInvoiceDraft } from "@/features/protect/services/invoices";

export const POST = withApiErrors(async (request: NextRequest) => {
  assertTrustedOrigin(request);
  const input = createInvoiceDraftSchema.parse(await request.json());
  return apiSuccess(await createInvoiceDraft(input), 201);
});
