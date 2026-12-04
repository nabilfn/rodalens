"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Wordmark } from "@/components/shared/wordmark";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setPending(true);
    try {
      const res = await fetch(mode === "login" ? "/auth/sign-in" : "/auth/sign-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error?.message ?? "Authentication failed. Please try again.");
        return;
      }
      if (mode === "signup" && body?.data?.needsEmailConfirmation) {
        setInfo("Check your email to confirm your account before signing in.");
        return;
      }
      const next = searchParams.get("next");
      router.push(next && next.startsWith("/") ? next : "/app");
      router.refresh();
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6 py-16">
      <Link href="/" className="text-xl">
        <Wordmark />
      </Link>
      <h1 className="mt-6 text-xl font-semibold text-ink">
        {mode === "login" ? "Sign in" : "Create your account"}
      </h1>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        <label className="text-sm font-medium text-ink" htmlFor="email">
          Email
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-control border border-line bg-white px-3 py-2 text-base text-ink"
          />
        </label>
        <label className="text-sm font-medium text-ink" htmlFor="password">
          Password
          <input
            id="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-control border border-line bg-white px-3 py-2 text-base text-ink"
          />
          <span className="mt-1 block text-xs font-normal text-titanium">
            At least 8 characters.
          </span>
        </label>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {info && (
          <p role="status" className="text-sm text-success">
            {info}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-11 items-center justify-center rounded-control bg-obsidian px-5 py-2.5 text-sm font-medium text-offwhite hover:bg-ink disabled:opacity-50"
        >
          {pending ? "Please wait…" : mode === "login" ? "Sign in" : "Sign up"}
        </button>
      </form>
      <p className="mt-6 text-sm text-titanium">
        {mode === "login" ? (
          <>
            No account yet?{" "}
            <Link href="/signup" className="font-medium text-ink underline">
              Sign up
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-ink underline">
              Sign in
            </Link>
          </>
        )}
      </p>
    </main>
  );
}
