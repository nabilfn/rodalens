import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { createSignedDownload } from "@/features/garage/services/vault";

type Params = { params: Promise<{ id: string }> };

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { id } = await params;
  // GET with short-lived signed URL; no origin check needed for reads.
  return apiSuccess({ url: await createSignedDownload(id) });
});
