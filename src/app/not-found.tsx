import Link from "next/link";
import { Wordmark } from "@/components/shared/wordmark";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <Wordmark className="text-xl" />
      <h1 className="mt-6 text-xl font-semibold text-ink">Page not found</h1>
      <p className="mt-2 text-sm text-titanium">
        The page you requested does not exist or you do not have access to it.
      </p>
      <Link href="/app" className="mt-6 inline-flex min-h-11 items-center rounded-control bg-obsidian px-4 py-2 text-sm font-medium text-offwhite">
        Back to app
      </Link>
    </main>
  );
}
