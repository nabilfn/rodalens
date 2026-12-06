"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatRm } from "@/lib/validation/schemas";

/** Small form primitives shared by Garage screens. */

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="block text-sm font-medium text-ink">
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-titanium">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "mt-1 w-full rounded-control border border-line bg-white px-3 py-2 text-base text-ink";

export function SubmitButton({ pending, label }: { pending: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 items-center justify-center rounded-control bg-obsidian px-4 py-2.5 text-sm font-medium text-offwhite hover:bg-ink disabled:opacity-50"
    >
      {pending ? "Saving…" : label}
    </button>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-danger">
      {message}
    </p>
  );
}

export function Money({ sen }: { sen: number | null }) {
  if (sen === null) return <span className="text-titanium">—</span>;
  return <span className="tabular">{formatRm(sen)}</span>;
}

export function useApi() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call(
    url: string,
    options: RequestInit,
    opts: { successMessage?: string; redirectTo?: string } = {},
  ): Promise<unknown | null> {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(url, {
        ...options,
        headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error?.message ?? "Something went wrong. Please try again.");
        return null;
      }
      if (opts.redirectTo) router.push(opts.redirectTo);
      else router.refresh();
      return body?.data ?? null;
    } catch {
      setError("Network error. Please check your connection and try again.");
      return null;
    } finally {
      setPending(false);
    }
  }

  return { pending, error, call, setError };
}
