import { listVault } from "@/features/garage/services/vault";
import { PageHeader, EmptyState, Card, btnSecondary } from "@/components/shared/ui";
import { VaultClient } from "@/features/garage/components/vault-client";

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ vehicleId?: string; kind?: string }>;
}) {
  const params = await searchParams;
  const vault = await listVault({ vehicleId: params.vehicleId, kind: params.kind });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        kicker="Ownership"
        title="Documents"
        subtitle="Your private vault of quotations, invoices and service documents. Nothing is analysed without your explicit action."
      />
      {vault.items.length === 0 ? (
        <EmptyState
          title="No documents yet"
          message="Upload a quotation, invoice or service receipt. Documents stay private to your account; AI extraction only runs when you explicitly request it."
        />
      ) : (
        <VaultClient initialItems={vault.items} vehicles={vault.vehicles} activeVehicleId={params.vehicleId ?? null} />
      )}
    </div>
  );
}
