import { PageHeader, Card, btnSecondary } from "@/components/shared/ui";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { CompareClient } from "@/features/verify/components/compare-client";

export default async function ComparePage() {
  const supabase = await createSupabaseServerClient();
  const cookieStore = await cookies();
  const requested = cookieStore.get("rl_vehicle")?.value ?? null;

  const { data: vehicles } = await supabase
    .from("vehicles")
    .select("id, make, model, variant, year")
    .is("archived_at", null)
    .order("created_at", { ascending: true });
  const list = (vehicles ?? []) as Array<{ id: string; make: string; model: string; variant: string | null; year: number }>;
  const activeId = list.find((v) => v.id === requested)?.id ?? list[0]?.id ?? null;

  // Confirmed quotes for the active vehicle (via its sessions)
  let confirmedQuotes: Array<{ id: string; label: string; totalSen: number }> = [];
  if (activeId) {
    const { data: sessions } = await supabase
      .from("repair_sessions")
      .select("id, vehicle_id, workshop_label")
      .eq("vehicle_id", activeId);
    const sessionIds = ((sessions ?? []) as Array<{ id: string; workshop_label: string | null }>).map((s) => s.id);
    if (sessionIds.length > 0) {
      const { data: quotes } = await supabase
        .from("quotes")
        .select("id, session_id, state, total_sen")
        .in("session_id", sessionIds)
        .eq("state", "confirmed");
      confirmedQuotes = ((quotes ?? []) as Array<{ id: string; session_id: string; total_sen: number }>).map((q) => ({
        id: q.id,
        label: ((sessions ?? []) as Array<{ id: string; workshop_label: string | null }>).find((s) => s.id === q.session_id)?.workshop_label ?? "Unnamed workshop",
        totalSen: q.total_sen,
      }));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        kicker="Intelligence"
        title="Compare quotations"
        subtitle="Put 2–4 confirmed quotations for the same vehicle side by side. Matching is deterministic; nothing is auto-accepted and no repair state changes here."
      />
      {list.length === 0 || confirmedQuotes.length < 2 ? (
        <Card>
          <p className="text-sm text-ink">
            {list.length === 0
              ? "Add a vehicle first."
              : "You need at least two confirmed quotations for this vehicle. Enter them in Verify first."}
          </p>
          <div className="mt-3">
            <a href="/app/verify" className={btnSecondary}>Go to Verify</a>
          </div>
        </Card>
      ) : (
        <CompareClient vehicles={list} activeVehicleId={activeId!} confirmedQuotes={confirmedQuotes} />
      )}
    </div>
  );
}
