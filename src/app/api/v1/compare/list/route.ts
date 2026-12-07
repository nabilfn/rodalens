import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { listComparisons } from "@/features/verify/services/compare";

export const GET = withApiErrors(async (request: NextRequest) => {
  const vehicleId = request.nextUrl.searchParams.get("vehicleId") ?? undefined;
  return apiSuccess(await listComparisons(vehicleId));
});
