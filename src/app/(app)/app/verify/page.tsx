import Link from "next/link";
import { cookies } from "next/headers";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAiAdapter } from "@/lib/ai/adapter";
import { PageHeader, Card, btnSecondary, StatusChip } from "@/components/shared/ui";
import { DocumentExtractFlow } from "@/features/verify/components/document-extract-flow";
import { ManualQuoteForm } from "@/features/verify/components/manual-quote-form";

export default async function VerifyPage() {
  await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  const cookieStore = await cookies();
  const requested = cookieStore.get("rl_vehicle")?.value ?? null;

  const { data: vehicles } = await supabase
    .from("vehicles")
    .select("id, make, model, variant, year")
    .is("archived_at", null)
    .order("created_at", { ascending: true });
  const list = (vehicles ?? []) as Array<{ id: string; make: string; model: string; variant: string | null; year: number }>;
  const active = list.find((v) => v.id === requested) ?? list[0] ?? null;
  const adapter = getAiAdapter();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        kicker="Intelligence · step 1 of 3"
        title="Verify a quotation"
        subtitle="Upload or enter a workshop quotation, review every extracted line, then confirm. Analysis compares against sourced evidence — where evidence is missing, we say so."
        actions={
          <>
            <Link href="/app/compare" className={btnSecondary}>Compare quotations</Link>
            <Link href="/app/repair" className={btnSecondary}>Repair sessions</Link>
          </>
        }
      />

      {/* Step indicator */}
      <ol className="flex flex-wrap gap-2 text-sm">
        {[
          { n: 1, label: "Upload or enter", active: true },
          { n: 2, label: "Review & correct", active: false },
          { n: 3, label: "Confirm & analyse", active: false },
        ].map((s) => (
          <li
            key={s.n}
            aria-current={s.active ? "step" : undefined}
            className={`flex min-h-10 items-center gap-2 rounded-chip px-4 py-2 ring-1 ${
              s.active ? "bg-obsidian font-medium text-white ring-obsidian" : "bg-white text-ink-soft ring-line"
            }`}
          >
            <span className="tabular">{s.n}</span> {s.label}
          </li>
        ))}
      </ol>

      {list.length === 0 ? (
        <Card>
          <p className="text-sm text-ink">Add a vehicle in the Garage first — quotations are always tied to one of your vehicles.</p>
          <div className="mt-3"><Link href="/app/garage" className={btnSecondary}>Go to Garage</Link></div>
        </Card>
      ) : (
        <>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="kicker">Selected vehicle</p>
                <p className="mt-1 text-sm font-medium text-ink">
                  {active!.make} {active!.model}{active!.variant ? ` ${active!.variant}` : ""}
                  <span className="tabular text-ink-soft"> · {active!.year}</span>
                </p>
              </div>
              <StatusChip
                tone={adapter.configured ? "success" : "neutral"}
                icon={adapter.configured ? "✓" : "○"}
                label={adapter.configured ? "AI analysis available" : "Manual entry only (no AI provider)"}
              />
            </div>
          </Card>

          <section aria-labelledby="upload-heading" className="flex flex-col gap-4">
            <h2 id="upload-heading" className="text-base font-semibold text-ink">Upload a photo or PDF of the quotation</h2>
            <div className="rounded-card border border-line bg-white p-6">
              <DocumentExtractFlow vehicleId={active!.id} />
            </div>
          </section>

          <section aria-labelledby="manual-heading" className="flex flex-col gap-4">
            <h2 id="manual-heading" className="text-base font-semibold text-ink">Or enter it manually</h2>
            <div className="rounded-card border border-line bg-white p-6">
              <ManualQuoteForm vehicleId={active!.id} />
            </div>
          </section>
        </>
      )}

      <p className="text-xs text-ink-soft">
        RodaLens never labels a workshop dishonest and does not diagnose mechanical faults. Evidence-based comparisons are informational; you make every decision.
      </p>
    </div>
  );
}
