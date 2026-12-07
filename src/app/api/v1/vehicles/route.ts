import { NextRequest } from "next/server";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { createVehicleSchema } from "@/lib/validation/schemas";
import { createVehicle, listVehicles } from "@/features/garage/services/vehicles";


export const GET = withApiErrors(async () => {
  const vehicles = await listVehicles();
  return apiSuccess(vehicles);
});

export const POST = withApiErrors(async (request: NextRequest) => {
  assertTrustedOrigin(request);
  const body = await request.json();
  const input = createVehicleSchema.parse(body);
  const vehicle = await createVehicle(input);
  return apiSuccess(vehicle, 201);
});
