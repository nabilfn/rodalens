import Link from "next/link";
import { Wordmark, Tagline } from "@/components/shared/wordmark";
import { btnLime, btnSecondary } from "@/components/shared/ui";

const STEPS = [
  {
    n: "01",
    title: "Record your vehicle",
    body: "Add your car, log real mileage and past services. Corrections stay in history — nothing is silently rewritten.",
  },
  {
    n: "02",
    title: "Understand the quotation",
    body: "Upload a photo or enter the lines. Review every item, check it against sourced maintenance schedules and curated local price evidence where it exists.",
  },
  {
    n: "03",
    title: "Decide with a clear record",
    body: "Accept the items you approve as an immutable snapshot, compare the final invoice line by line, and close the repair with your history updated once.",
  },
];

const PRINCIPLES = [
  { title: "Evidence, not vibes", body: "Price assessments only use curated comparable references with provenance. When evidence is missing, we say insufficient — we never invent a range." },
  { title: "Your data, your call", body: "Records are private to your account. AI extraction only runs when you explicitly consent, per document. You confirm every value before it counts." },
  { title: "Any workshop", body: "No workshop account needed. RodaLens records your decisions and keeps the receipts straight — approval by you is never mistaken for workshop confirmation." },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Wordmark className="text-xl" />
        <nav className="flex items-center gap-3">
          <Link href="/login" className="text-sm font-medium text-ink hover:underline">Sign in</Link>
          <Link href="/signup" className={btnLime + " !min-h-10"}>Get started</Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pt-14 pb-20">
        <Tagline />
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.15] tracking-tight text-ink sm:text-5xl">
          A second pair of eyes at the workshop.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-ink-soft">
          RodaLens helps vehicle owners understand, verify and record automotive service decisions at any workshop in
          Malaysia — using your own history, sourced maintenance schedules and curated price evidence.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/signup" className={btnLime}>Create an account</Link>
          <Link href="/login" className={btnSecondary}>Sign in</Link>
        </div>
        <p className="mt-6 max-w-xl text-xs text-ink-soft">
          Works with any workshop — no workshop account required. Price checks use curated comparable evidence; where
          evidence is insufficient, RodaLens says so instead of guessing.
        </p>
      </section>

      {/* How it works */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <p className="kicker">How it works</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink">Three steps, one honest record.</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n}>
                <p className="tabular text-3xl font-semibold text-volt" style={{ WebkitTextStroke: "0px" }}>
                  <span className="inline-block rounded-chip bg-obsidian px-3 py-1 text-white">{s.n}</span>
                </p>
                <h3 className="mt-4 text-base font-semibold text-ink">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Principles */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <p className="kicker">Why RodaLens</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink">Built on evidence and privacy.</h2>
        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {PRINCIPLES.map((p) => (
            <div key={p.title} className="border-l-2 border-volt pl-4">
              <h3 className="text-base font-semibold text-ink">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-obsidian">
        <div className="mx-auto max-w-6xl px-6 py-16 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-white">Your car. Your clarity.</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-gray-300">
            Free during the pilot. Informational only — RodaLens does not diagnose faults or guarantee prices.
          </p>
          <div className="mt-6 flex justify-center">
            <Link href="/signup" className={btnLime}>Create an account</Link>
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-6 py-8 text-xs text-ink-soft">
        RodaLens · TakTidur.exe · Informational product — not mechanical advice, legal determination or price guarantee.
      </footer>
    </div>
  );
}
