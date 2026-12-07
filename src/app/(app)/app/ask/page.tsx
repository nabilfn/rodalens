import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, Card, StatusChip } from "@/components/shared/ui";
import { AskClient } from "@/features/ask/components/ask-client";

export default async function AskPage() {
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

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        kicker="Intelligence"
        title="Ask RodaLens"
        subtitle="Vehicle-aware answers grounded in your own records — mileage, services, maintenance rules and spending. It cannot diagnose faults or judge workshops."
      />
      {list.length === 0 ? (
        <Card><p className="text-sm text-ink">Add a vehicle first — answers are always grounded in one vehicle's records.</p></Card>
      ) : (
        <AskClient
          vehicleId={active!.id}
          vehicleLabel={`${active!.make} ${active!.model}${active!.variant ? ` ${active!.variant}` : ""}`}
        />
      )}
    </div>
  );
}
