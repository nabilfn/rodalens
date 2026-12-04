import { NextRequest } from "next/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { updateVehicleSchema } from "@/lib/validation/schemas";
import { getVehicle, updateVehicle } from "@/features/garage/services/vehicles";


type Params = { params: Promise<{ id: string }> };

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { id } = await params;
  return apiSuccess(await getVehicle(id));
});

export const PATCH = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { id } = await params;
  const input = updateVehicleSchema.parse(await request.json());
  return apiSuccess(await updateVehicle(id, input));
});
