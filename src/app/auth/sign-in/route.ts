import { NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ApiError, apiFailure, apiSuccess, withApiErrors } from "@/lib/api/envelope";
import { z } from "zod";
import { assertTrustedOrigin } from "@/lib/api/origin";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(100),
});

export const POST = withApiErrors(async (request: NextRequest) => {
  assertTrustedOrigin(request);
  const input = credentialsSchema.parse(await request.json());
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });
  if (error) {
    // Do not distinguish "unknown email" from "wrong password".
    return apiFailure(new ApiError("UNAUTHORIZED", "Invalid email or password."));
  }
  return apiSuccess({ ok: true });
});
