import { Wordmark } from "@/components/shared/wordmark";

export const metadata = { title: "Offline — RodaLens" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <Wordmark className="text-xl" />
      <h1 className="mt-6 text-xl font-semibold text-ink">You're offline</h1>
      <p className="mt-2 text-sm text-ink-soft">
        RodaLens needs a connection to load your vehicle data, quotations and documents. Nothing is lost — reconnect
        and try again. For safety, offline use never queues approvals or AI actions.
      </p>
    </main>
  );
}
