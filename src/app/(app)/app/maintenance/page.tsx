import { PageHeader, EmptyState } from "@/components/shared/ui";

export default function MaintenancePage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        kicker="RodaLens v1.1"
        title="Maintenance"
        subtitle="This area is part of the v1.1 expansion and is being built."
      />
      <EmptyState title="Coming in v1.1" message="This feature is under active development on the v1.1 branch." />
    </div>
  );
}
