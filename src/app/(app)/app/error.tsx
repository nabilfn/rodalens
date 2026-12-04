"use client";

export default function AppError() {
  return (
    <div role="alert" className="rounded-card border border-danger/30 bg-white p-6">
      <h1 className="text-base font-semibold text-danger">Something went wrong</h1>
      <p className="mt-2 text-sm text-ink">
        This section could not be loaded. Your data was not changed. Please try
        again.
      </p>
    </div>
  );
}
