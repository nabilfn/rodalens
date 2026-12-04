/**
 * Explicit "not implemented yet" scaffold for module routes. Honest by
 * design — never shows fake totals, actions or data (MASTER_PROMPT step 1.2).
 */
export function ModuleScaffold({
  title,
  owner,
  description,
}: {
  title: string;
  owner: string;
  description: string;
}) {
  return (
    <section aria-labelledby="module-title" className="rounded-card border border-line bg-white p-6">
      <p className="text-xs font-medium uppercase tracking-wide text-titanium">
        Not implemented yet
      </p>
      <h1 id="module-title" className="mt-1 text-xl font-semibold text-ink">
        {title}
      </h1>
      <p className="mt-2 max-w-prose text-sm text-ink">{description}</p>
      <dl className="mt-4 grid gap-1 text-sm text-titanium sm:grid-cols-2">
        <div>
          <dt className="inline font-medium text-ink">Planned owner: </dt>
          <dd className="inline">{owner}</dd>
        </div>
        <div>
          <dt className="inline font-medium text-ink">Status: </dt>
          <dd className="inline">Foundation scaffold only</dd>
        </div>
      </dl>
    </section>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-card border border-dashed border-line bg-white p-6 text-sm text-titanium">
      {message}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-card border border-danger/30 bg-white p-4 text-sm text-danger">
      {message}
    </div>
  );
}
