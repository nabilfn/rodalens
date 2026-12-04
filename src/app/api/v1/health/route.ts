import { apiSuccess, withApiErrors } from "@/lib/api/envelope";


export const GET = withApiErrors(async () => {
  return apiSuccess({ status: "ok", service: "rodalens-api", version: "v1" });
});
