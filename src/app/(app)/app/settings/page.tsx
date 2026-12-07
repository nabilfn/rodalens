import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { PageHeader, Card, SectionHeading, btnSecondary } from "@/components/shared/ui";
import Link from "next/link";

export default async function SettingsPage() {
  const user = await requireAuthenticatedUser();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader kicker="Account" title="Settings" subtitle="Account information, privacy controls and data actions." />

      <section className="flex flex-col gap-3">
        <SectionHeading title="Account" />
        <Card>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div><dt className="text-ink-soft">Signed in as</dt><dd className="font-medium text-ink">{user.email}</dd></div>
            <div><dt className="text-ink-soft">User ID</dt><dd className="font-mono text-xs text-ink-soft">{user.id.slice(0, 8)}…</dd></div>
          </dl>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeading title="Your data" />
        <Card>
          <p className="text-sm text-ink">
            Vehicle records, mileage history and expenses are private to your account and protected by database-level
            policies. Documents live in private storage; downloads use short-lived links.
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            <li><Link href="/app/documents" className="text-sm text-ink underline">Manage documents (download/delete)</Link></li>
            <li><Link href="/app/expenses" className="text-sm text-ink underline">Review recorded expenses</Link></li>
          </ul>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeading title="AI processing" />
        <Card>
          <p className="text-sm text-ink">
            Document extraction and odometer scanning send the specific file to the ILMU AI service only after you
            tick the consent box for that action. Ask RodaLens sends a summary of the selected vehicle's records with
            each question. Chat history is never stored. Scan images are not retained.
          </p>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeading title="Data export" />
        <Card>
          <p className="text-sm text-ink">
            Export your vehicle history as a branded PDF passport (privacy by default: no plate/VIN or documents).
          </p>
          <p className="mt-2 text-xs text-ink-soft">
            Open your vehicle's History &amp; Passport page and use Export PDF.
          </p>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeading title="About" />
        <Card>
          <p className="text-sm text-ink-soft">
            RodaLens v1.1 · Your car. Your clarity. · Informational only — not mechanical advice, price guarantees,
            or a certification of vehicle condition.
          </p>
        </Card>
      </section>
    </div>
  );
}
