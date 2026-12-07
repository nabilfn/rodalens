import Link from "next/link";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { listVehicles } from "@/features/garage/services/vehicles";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { ManualQuoteForm } from "@/features/verify/components/manual-quote-form";
import { DocumentExtractFlow } from "@/features/verify/components/document-extract-flow";
import { getAiAdapter } from "@/lib/ai/adapter";

export default async function VerifyPage() {
  await requireAuthenticatedUser();
  const adapter = getAiAdapter();

  let vehicles: Awaited<ReturnType<typeof listVehicles>> = [];
  let loadError: string | null = null;
  try {
    vehicles = await listVehicles();
  } catch {
    loadError = "Could not load your vehicles. Add one in the Garage first.";
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-xl font-semibold text-ink">Verify</h1>
        <p className="mt-1 text-sm text-titanium">
          Enter a workshop quotation and compare it against sourced local evidence.
        </p>
      </header>

      <section aria-labelledby="ai-status-heading" className="rounded-card border border-line bg-white p-4 text-sm">
        <h2 id="ai-status-heading" className="sr-only">Document analysis status</h2>
        {adapter.configured ? (
          <p className="text-ink">
            Document analysis is available. Photos/PDFs are processed server-side only after your explicit action; manual entry always remains available.
          </p>
        ) : (
          <p className="text-ink">
            <span className="font-medium">Document analysis is not configured.</span> Quotations
            can be entered manually below — the full workflow works without it. Upload and AI
            extraction will be enabled when a provider is configured.
          </p>
        )}
      </section>

      {loadError && <ErrorState message={loadError} />}
      {!loadError && vehicles.length === 0 && (
        <EmptyState message="No vehicles found. Create a vehicle in the Garage first — quotations are always tied to one of your vehicles." />
      )}

      {vehicles.length > 0 && (
        <section aria-labelledby="entry-heading" className="rounded-card border border-line bg-white p-6">
          <h2 id="entry-heading" className="text-base font-semibold text-ink">
            Manual quotation entry
          </h2>
          <p className="mt-1 text-sm text-titanium">
            Enter the quotation lines exactly as printed. You will confirm the draft before any analysis.
          </p>
          <div className="mt-4 flex flex-col gap-8">
            {vehicles.map((v) => (
              <details key={v.id} className="rounded-control border border-line/70 p-4">
                <summary className="cursor-pointer text-sm font-medium text-ink">
                  {v.make} {v.model}{v.variant ? ` ${v.variant}` : ""} <span className="tabular text-titanium">· {v.year}</span>
                </summary>
                <div className="mt-4 flex flex-col gap-6">
                  <DocumentExtractFlow vehicleId={v.id} />
                  <details className="rounded-control border border-line/70 p-4">
                    <summary className="cursor-pointer text-sm font-medium text-ink">
                      Or enter the quotation manually
                    </summary>
                    <div className="mt-4">
                      <ManualQuoteForm vehicleId={v.id} />
                    </div>
                  </details>
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      <p className="text-xs text-titanium">
        RodaLens never labels a workshop dishonest and does not diagnose mechanical faults. Evidence-based comparisons are informational. <Link href="/app" className="underline">Back to overview</Link>
      </p>
    </div>
  );
}
