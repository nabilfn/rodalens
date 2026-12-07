import { NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiFailure, apiSuccess, ApiError } from "@/lib/api/envelope";
import { withApiErrors } from "@/lib/api/envelope";
import { z } from "zod";
import { assertTrustedOrigin } from "@/lib/api/origin";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(100),
});

const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

export const POST = withApiErrors(async (request: NextRequest) => {
  assertTrustedOrigin(request);
  const input = credentialsSchema.parse(await request.json());
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      // Configured in the Supabase dashboard; document exact value in setup docs.
      emailRedirectTo: `${APP_URL}/auth/callback`,
    },
  });
  if (error) {
    return apiFailure(new ApiError("VALIDATION_ERROR", error.message));
  }
  return apiSuccess({
    userId: data.user?.id ?? null,
    // Honest signal: when email confirmation is enabled there is no session yet.
    needsEmailConfirmation: data.session === null,
  }, 201);
});
