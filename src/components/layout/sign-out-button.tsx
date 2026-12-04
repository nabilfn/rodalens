"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setError(null);
    const res = await fetch("/auth/sign-out", { method: "POST" });
    if (!res.ok) {
      setError("Sign out failed. Please try again.");
      return;
    }
    startTransition(() => {
      router.push("/login");
      router.refresh();
    });
  }

  return (
    <div className={compact ? "flex items-center gap-2" : "w-full"}>
      <button
        type="button"
        onClick={signOut}
        disabled={pending}
        className={`inline-flex min-h-11 items-center rounded-control border border-line bg-white px-3 py-2 text-sm font-medium text-ink hover:bg-offwhite disabled:opacity-50 ${
          compact ? "" : "w-full"
        }`}
      >
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {error && (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
