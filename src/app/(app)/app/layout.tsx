import Link from "next/link";
import { cookies } from "next/headers";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { Wordmark } from "@/components/shared/wordmark";
import { AppSidebar, MobileNav, type NavVehicle } from "@/components/layout/app-nav";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Auth-dependent shell.
export const instant = false;

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const { data: vehicles } = await supabase
    .from("vehicles")
    .select("id, make, model, year, variant, archived_at")
    .is("archived_at", null)
    .order("created_at", { ascending: true });
  const navVehicles = (vehicles ?? []) as Array<NavVehicle & { archived_at: string | null }>;

  // Active vehicle persisted per user via cookie; validated server-side on
  // every data request (services always re-check ownership).
  const cookieStore = await cookies();
  const requested = cookieStore.get("rl_vehicle")?.value ?? null;
  const activeVehicleId =
    navVehicles.find((v) => v.id === requested)?.id ?? navVehicles[0]?.id ?? null;

  return (
    <div className="min-h-screen">
      <AppSidebar vehicles={navVehicles} activeVehicleId={activeVehicleId} />

      <div className="md:pl-60">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-white/95 px-4 py-3 backdrop-blur md:hidden">
          <Link href="/app" className="text-base">
            <Wordmark />
          </Link>
          <SignOutButton compact />
        </header>

        {/* Desktop top bar: user + sign out */}
        <header className="hidden items-center justify-end gap-3 border-b border-line bg-white px-8 py-3 md:flex">
          <span className="text-xs text-ink-soft">{user?.email}</span>
          <SignOutButton compact />
        </header>

        <main className="mx-auto max-w-5xl px-4 py-6 pb-28 sm:px-6 md:px-8 md:pb-12">
          {children}
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
