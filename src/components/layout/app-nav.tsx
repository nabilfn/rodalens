"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Wordmark } from "@/components/shared/wordmark";

/**
 * v1.1 navigation model (directive §3.2). Desktop: grouped sidebar with
 * compact brand. Mobile: 4 primary destinations + More sheet.
 */

type NavItem = {
  href: string;
  label: string;
  icon: React.ReactNode;
  primary?: boolean;
  alsoMatches?: string[];
};

export interface NavVehicle {
  id: string;
  make: string;
  model: string;
  year: number;
  variant: string | null;
}

const GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Overview",
    items: [
      { href: "/app", label: "Home", primary: true, icon: <HomeIcon /> },
      { href: "/app/garage", label: "My Garage", primary: true, icon: <GarageIcon /> },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { href: "/app/verify", label: "Verify quotation", primary: true, icon: <VerifyIcon /> },
      { href: "/app/compare", label: "Compare quotations", icon: <CompareIcon /> },
      { href: "/app/ask", label: "Ask RodaLens", icon: <AskIcon /> },
    ],
  },
  {
    label: "Vehicle care",
    items: [
      { href: "/app/repair", label: "Active repairs", primary: true, icon: <RepairIcon /> },
      { href: "/app/maintenance", label: "Maintenance", icon: <WrenchIcon /> },
      { href: "/app/passport", label: "History & Passport", icon: <PassportIcon /> },
    ],
  },
  {
    label: "Ownership",
    items: [
      { href: "/app/expenses", label: "Expenses & Budget", icon: <ExpenseIcon />, alsoMatches: ["/app/budget"] },
      { href: "/app/documents", label: "Documents", icon: <DocIcon /> },
    ],
  },
  {
    label: "Account",
    items: [{ href: "/app/settings", label: "Settings", icon: <GearIcon /> }],
  },
];

const MOBILE_PRIMARY = GROUPS.flatMap((g) => g.items).filter((i) => i.primary);

export function AppSidebar({ vehicles, activeVehicleId }: { vehicles: NavVehicle[]; activeVehicleId: string | null }) {
  const pathname = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-white md:flex">
      <div className="px-4 pt-5">
        <Link href="/app" className="text-lg">
          <Wordmark />
        </Link>
      </div>
      <VehicleSwitcher vehicles={vehicles} activeVehicleId={activeVehicleId} />
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-2 pb-4">
        {GROUPS.map((group) => (
          <div key={group.label} className="mt-4">
            <p className="kicker px-3">{group.label}</p>
            <ul className="mt-1">
              {group.items.map((item) => {
                // Segment-aware matching: "/app" is exact-only so it never
                // lights up alongside "/app/garage"; deeper items match their
                // own segment ("/app/garage" and "/app/garage/[id]").
                const aliases = "alsoMatches" in item ? (item.alsoMatches as string[]) : [];
                const matches =
                  aliases.some((a) => pathname === a || pathname.startsWith(a + "/")) ||
                  pathname === item.href ||
                  pathname.startsWith(item.href + "/");
                const active =
                  item.href === "/app" ? pathname === "/app" : matches;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-10 items-center gap-2.5 rounded-control px-3 py-2 text-sm ${
                        active
                          ? "bg-obsidian font-medium text-white"
                          : "text-ink hover:bg-canvas"
                      }`}
                    >
                      <span aria-hidden="true" className={active ? "text-volt" : "text-ink-soft"}>
                        {item.icon}
                      </span>
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreItems = GROUPS.flatMap((g) => g.items).filter((i) => !i.primary);

  return (
    <>
      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white md:hidden">
        <ul className="flex">
          {MOBILE_PRIMARY.map(({ href, label, icon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${
                    active ? "font-semibold text-ink" : "text-ink-soft"
                  }`}
                >
                  <span aria-hidden="true">{icon}</span>
                  {label}
                </Link>
              </li>
            );
          })}
          <li className="flex-1">
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] text-ink-soft"
            >
              <span aria-hidden="true"><MoreIcon /></span>
              More
            </button>
          </li>
        </ul>
      </nav>
      {moreOpen && <MoreSheet items={moreItems} pathname={pathname} onClose={() => setMoreOpen(false)} />}
    </>
  );
}

function MoreSheet({
  items,
  pathname,
  onClose,
}: {
  items: Array<{ href: string; label: string; icon: React.ReactNode }>;
  pathname: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="More navigation">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 rounded-t-card bg-white p-4 pb-8">
        <p className="kicker px-2">More</p>
        <ul className="mt-2 grid grid-cols-3 gap-2">
          {items.map(({ href, label, icon }) => {
            const active = pathname.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-card border p-2 text-center text-xs ${
                    active ? "border-obsidian bg-obsidian text-white" : "border-line bg-white text-ink"
                  }`}
                >
                  <span aria-hidden="true">{icon}</span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function VehicleSwitcher({ vehicles, activeVehicleId }: { vehicles: NavVehicle[]; activeVehicleId: string | null }) {
  const router = useRouter();
  const active = vehicles.find((v) => v.id === activeVehicleId) ?? vehicles[0] ?? null;

  if (vehicles.length === 0) {
    return (
      <div className="mx-3 mt-4 rounded-card border border-dashed border-line p-3 text-xs text-ink-soft">
        No vehicles yet — add one in <Link href="/app/garage" className="underline">My Garage</Link>.
      </div>
    );
  }

  return (
    <div className="px-3 pt-4">
      <label className="kicker mb-1 block" htmlFor="vehicle-switcher">
        Active vehicle
      </label>
      <select
        id="vehicle-switcher"
        className="w-full rounded-control border border-line bg-white px-3 py-2 text-sm font-medium text-ink"
        value={active?.id ?? ""}
        onChange={(e) => {
          // Persist selection; layouts read it server-side per request.
          document.cookie = `rl_vehicle=${e.currentTarget.value}; path=/; max-age=31536000; samesite=lax`;
          router.refresh();
        }}
      >
        {vehicles.map((v) => (
          <option key={v.id} value={v.id}>
            {v.make} {v.model}
            {v.variant ? ` ${v.variant}` : ""} · {v.year}
          </option>
        ))}
      </select>
    </div>
  );
}

// Icons (16-18px, stroke-based, consistent)
const stroke = { fill: "none", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
function HomeIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-5v-6h-4v6H5a1 1 0 01-1-1v-8z" {...stroke} stroke="currentColor" /></svg>;
}
function GarageIcon() {
  // Distinct "garage/cars" glyph — deliberately different from the house icon.
  return (
    <svg width="17" height="17" viewBox="0 0 24 24">
      <path d="M3 21v-8l2-5h14l2 5v8" {...stroke} stroke="currentColor" />
      <path d="M3 13h18" {...stroke} stroke="currentColor" />
      <circle cx="7.5" cy="17" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="16.5" cy="17" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  );
}
function VerifyIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" {...stroke} stroke="currentColor" /><path d="M20 20l-3.5-3.5" {...stroke} stroke="currentColor" /></svg>;
}
function CompareIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24"><path d="M12 3v18M7 7H4v13h3M17 7h3v13h-3M7 12h3M14 12h3" {...stroke} stroke="currentColor" /></svg>;
}
function AskIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24"><path d="M21 12a8 8 0 10-3.5 6.6L21 20l-1.2-3.4A8 8 0 0021 12z" {...stroke} stroke="currentColor" /><path d="M9 11h6M9 14h4" {...stroke} stroke="currentColor" /></svg>;
}
function RepairIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 00-5.6 5L4 16.4V20h3.6l5.1-5.1a4 4 0 005-5.6l-2.5 2.5-2.1-2.1 2.6-3.4z" {...stroke} stroke="currentColor" /></svg>;
}
function WrenchIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24"><path d="M6 21l6-6M7.5 3.5a5 5 0 106.4 6.4L21 3l-3-3-7.1 7.1" {...stroke} stroke="currentColor" /></svg>;
}
function PassportIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2" {...stroke} stroke="currentColor" /><path d="M9 8h6M9 12h6M9 16h3" {...stroke} stroke="currentColor" /></svg>;
}
function ExpenseIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24"><path d="M4 19V5M4 19h16M7 15l3-4 3 2 5-6" {...stroke} stroke="currentColor" /></svg>;
}
function DocIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24"><path d="M7 3h7l5 5v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z" {...stroke} stroke="currentColor" /><path d="M14 3v5h5" {...stroke} stroke="currentColor" /></svg>;
}
function GearIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" {...stroke} stroke="currentColor" /><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6l1.4 1.4m10 10l1.4 1.4m0-12.8l-1.4 1.4m-10 10L5.6 18.4" {...stroke} stroke="currentColor" /></svg>;
}
function MoreIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6" fill="currentColor" /><circle cx="12" cy="12" r="1.6" fill="currentColor" /><circle cx="19" cy="12" r="1.6" fill="currentColor" /></svg>;
}
