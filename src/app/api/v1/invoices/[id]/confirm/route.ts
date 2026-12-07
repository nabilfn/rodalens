import { NextRequest } from "next/server";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { confirmInvoice } from "@/features/protect/services/invoices";

type Params = { params: Promise<{ id: string }> };

export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { id } = await params;
  return apiSuccess(await confirmInvoice(id));
});
