import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { extractQuoteFromDocument } from "@/features/verify/services/quotes";

type Params = { params: Promise<{ id: string }> };

/**
 * Explicit analysis action on a stored document. Without a configured AI
 * provider this returns a clear SERVICE_UNAVAILABLE with manual-entry
 * guidance — never a fabricated extraction.
 */
export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { id } = await params;
  const url = new URL(_request.url);
  const vehicleId = url.searchParams.get("vehicleId") ?? "";
  return apiSuccess(await extractQuoteFromDocument(vehicleId, id));
});
