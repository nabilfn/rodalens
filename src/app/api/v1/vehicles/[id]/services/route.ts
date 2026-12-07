import { NextRequest } from "next/server";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { createServiceRecordSchema } from "@/lib/validation/schemas";
import {
  addServiceRecord,
  listServiceRecords,
} from "@/features/garage/services/service-records";

type Params = { params: Promise<{ id: string }> };

export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { id } = await params;
  return apiSuccess(await listServiceRecords(id));
});

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { id } = await params;
  const input = createServiceRecordSchema.parse(await request.json());
  return apiSuccess(await addServiceRecord(id, input), 201);
});
