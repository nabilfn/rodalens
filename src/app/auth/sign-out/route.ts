import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiSuccess, withApiErrors } from "@/lib/api/envelope";

export const POST = withApiErrors(async () => {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  return apiSuccess({ ok: true });
});
