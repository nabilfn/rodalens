import Link from "next/link";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { Wordmark } from "@/components/shared/wordmark";
import { AppNav } from "@/components/layout/app-nav";
import { getAuthenticatedUser } from "@/lib/supabase/server";

// Auth-dependent shell: cookies() in the layout blocks prerendering.
export const instant = false;

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getAuthenticatedUser();
  const email = user?.email ?? "account";

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r border-line bg-white px-4 py-6 md:flex">
        <Link href="/app" className="px-2 text-lg">
          <Wordmark />
        </Link>
        <AppNav orientation="sidebar" className="mt-8" />
        <div className="mt-auto">
          <SignOutButton />
        </div>
      </aside>

      <div className="md:pl-56">
        {/* Mobile header */}
        <header className="flex items-center justify-between border-b border-line bg-white px-4 py-3 md:hidden">
          <Wordmark />
          <SignOutButton compact />
        </header>

        <main className="mx-auto max-w-3xl px-4 py-6 pb-24 md:pb-10" data-user-email={email}>
          {children}
        </main>
      </div>

      {/* Mobile bottom nav: Garage / Verify / Repair / account */}
      <nav
        aria-label="Main navigation"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white md:hidden"
      >
        <AppNav orientation="bottom" />
      </nav>
    </div>
  );
}
