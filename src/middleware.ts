import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: Parameters<typeof updateSession>[0]) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match everything except static assets and internal Next.js paths.
     * API routes are included so unauthenticated API requests are cut off
     * early; API handlers still re-verify the user server-side.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
