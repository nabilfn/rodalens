import { NextRequest, NextResponse } from "next/server";
import { withApiErrors } from "@/lib/api/envelope";
import { assertTrustedOrigin } from "@/lib/api/origin";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { getPassport, renderPassportPdf } from "@/features/passport/services/passport";

type Params = { params: Promise<{ id: string }> };

export const GET = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { id } = await params;
  // GET for download convenience; origin check skipped for GET but auth is enforced.
  const user = await requireAuthenticatedUser();
  await enforceRateLimit("confirm", user.id);
  const data = await getPassport(id);
  const pdf = await renderPassportPdf(data, new Date());
  return new NextResponse(pdf as unknown as BodyInit, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="rodalens-passport-${data.vehicle.make}-${data.vehicle.model}-${new Date().toISOString().slice(0, 10)}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
});
