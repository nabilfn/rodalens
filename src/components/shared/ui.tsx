import Link from "next/link";
import { Wordmark } from "@/components/shared/wordmark";

/** Consistent page header: kicker, title, subtitle, actions slot, breadcrumb back-link. */
export function PageHeader({
  kicker,
  title,
  subtitle,
  actions,
  backHref,
  backLabel,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <header className="flex flex-col gap-2">
      {backHref && (
        <Link href={backHref} className="text-xs font-medium text-ink-soft hover:text-ink">
          ← {backLabel ?? "Back"}
        </Link>
      )}
      {kicker && <p className="kicker">{kicker}</p>}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="page-subtitle mt-1 max-w-2xl">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** Primary/secondary button styles used across the app. */
export const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-obsidian px-4 py-2.5 text-sm font-medium text-white hover:bg-obsidian-soft disabled:opacity-50";
export const btnLime =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-volt px-4 py-2.5 text-sm font-semibold text-obsidian hover:brightness-95 disabled:opacity-50";
export const btnSecondary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-line bg-white px-4 py-2.5 text-sm font-medium text-ink hover:bg-canvas disabled:opacity-50";
export const btnDanger =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-danger/40 bg-white px-4 py-2.5 text-sm font-medium text-danger hover:bg-danger-soft disabled:opacity-50";

/** Card surface. */
export function Card({
  children,
  className = "",
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "section" | "li";
}) {
  return (
    <Tag className={`rounded-card border border-line bg-white p-5 ${className}`}>
      {children}
    </Tag>
  );
}

/** Metric block: big tabular number + label. */
export function Metric({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "warning" | "success";
}) {
  return (
    <div className="rounded-card border border-line bg-white p-4">
      <p className="kicker">{label}</p>
      <p
        className={`tabular mt-1 text-2xl font-semibold tracking-tight ${
          tone === "warning" ? "text-warning" : tone === "success" ? "text-success" : "text-ink"
        }`}
      >
        {value}
      </p>
      {sub && <p className="mt-0.5 text-xs text-ink-soft">{sub}</p>}
    </div>
  );
}

/** Status chip — icon + label (never colour alone). */
export function StatusChip({
  tone,
  label,
  icon,
}: {
  tone: "neutral" | "success" | "warning" | "danger" | "info";
  label: string;
  icon?: string;
}) {
  const cls = {
    neutral: "bg-canvas text-ink-soft ring-line",
    success: "bg-success-soft text-success ring-success/30",
    warning: "bg-warning-soft text-warning ring-warning/30",
    danger: "bg-danger-soft text-danger ring-danger/30",
    info: "bg-info-soft text-info ring-info/30",
  }[tone];
  return (
    <span className={`inline-flex items-center gap-1 rounded-chip px-2.5 py-1 text-xs font-medium ring-1 ${cls}`}>
      {icon && <span aria-hidden="true">{icon}</span>}
      {label}
    </span>
  );
}

/** Empty state with optional action. */
export function EmptyState({
  title,
  message,
  action,
}: {
  title?: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-line bg-white p-8 text-center">
      {title && <p className="text-sm font-medium text-ink">{title}</p>}
      <p className="mx-auto mt-1 max-w-sm text-sm text-ink-soft">{message}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

/** Section heading inside pages. */
export function SectionHeading({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {action}
    </div>
  );
}

export function ErrorState({ message, title }: { message: string; title?: string }) {
  return (
    <div role="alert" className="rounded-card border border-danger/40 bg-danger-soft p-4 text-sm text-danger">
      {title && <p className="font-medium">{title}</p>}
      {message}
    </div>
  );
}
