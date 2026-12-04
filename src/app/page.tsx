import Link from "next/link";
import { Wordmark, Tagline } from "@/components/shared/wordmark";

export default function LandingPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <Wordmark className="text-2xl" />
      <Tagline />
      <h1 className="mt-8 text-3xl font-semibold leading-tight text-ink sm:text-4xl">
        A second pair of eyes at the workshop.
      </h1>
      <p className="mt-4 max-w-prose text-base text-ink">
        RodaLens helps vehicle owners understand, verify and record automotive
        service decisions at any workshop — using your own service history,
        sourced maintenance schedules and comparable local price evidence. No
        workshop account required.
      </p>
      <p className="mt-3 max-w-prose text-sm text-titanium">
        Price assessments use curated comparable evidence only. Where evidence
        is insufficient, we say so instead of guessing.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/signup"
          className="inline-flex min-h-11 items-center rounded-control bg-obsidian px-5 py-2.5 text-sm font-medium text-offwhite hover:bg-ink"
        >
          Create an account
        </Link>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-control border border-line bg-white px-5 py-2.5 text-sm font-medium text-ink hover:bg-offwhite"
        >
          Sign in
        </Link>
      </div>
      <p className="mt-10 text-xs text-titanium">
        RodaLens is informational. It does not diagnose mechanical faults or
        provide professional advice.
      </p>
    </main>
  );
}
