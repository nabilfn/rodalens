import { NextRequest } from "next/server";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { createOdometerSchema } from "@/lib/validation/schemas";
import { addOdometerReading, listOdometer } from "@/features/garage/services/odometer";

type Params = { params: Promise<{ id: string }> };

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { id } = await params;
  return apiSuccess(await listOdometer(id));
});

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { id } = await params;
  const input = createOdometerSchema.parse(await request.json());
  return apiSuccess(await addOdometerReading(id, input), 201);
});
