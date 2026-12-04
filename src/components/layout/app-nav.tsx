"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/app/garage", label: "Garage", icon: GarageIcon },
  { href: "/app/verify", label: "Verify", icon: VerifyIcon },
  { href: "/app/repair", label: "Repair", icon: RepairIcon },
  { href: "/app", label: "Overview", icon: HomeIcon, mobileOnly: true },
];

export function AppNav({
  orientation,
  className = "",
}: {
  orientation: "sidebar" | "bottom";
  className?: string;
}) {
  const pathname = usePathname();
  const items = ITEMS.filter((i) => !i.mobileOnly || orientation === "bottom");

  return (
    <ul
      className={
        orientation === "bottom"
          ? `flex ${className}`
          : `flex flex-col gap-1 ${className}`
      }
    >
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/app" ? pathname === "/app" : pathname.startsWith(href);
        return (
          <li key={href} className="flex-1 md:flex-none">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-2 rounded-control px-3 py-2 text-sm font-medium ${
                active
                  ? "bg-obsidian text-offwhite"
                  : "text-ink hover:bg-offwhite"
              } ${orientation === "bottom" ? "flex-col gap-0.5 py-2.5 text-xs" : ""}`}
            >
              <Icon active={active} />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

type IconProps = { active: boolean };
function iconColor(active: boolean) {
  return active ? "currentColor" : "#737F8C";
}
function GarageIcon({ active }: IconProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 10l9-6 9 6v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1v-9z" stroke={iconColor(active)} strokeWidth="1.6" />
    </svg>
  );
}
function VerifyIcon({ active }: IconProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="7" stroke={iconColor(active)} strokeWidth="1.6" />
      <path d="M20 20l-3.5-3.5" stroke={iconColor(active)} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
function RepairIcon({ active }: IconProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M14.7 6.3a4 4 0 00-5.6 5L4 16.4V20h3.6l5.1-5.1a4 4 0 005-5.6l-2.5 2.5-2.1-2.1 2.6-3.4z" stroke={iconColor(active)} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
function HomeIcon({ active }: IconProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2" stroke={iconColor(active)} strokeWidth="1.6" />
    </svg>
  );
}
