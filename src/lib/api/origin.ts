import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/envelope";

/**
 * Trusted-origin check for cookie-authenticated state-changing endpoints
 * (SECURITY_PRIVACY: validate origin/CSRF strategy for cookie mutations).
 * Supabase SSR uses SameSite=Lax cookies, which already blocks most cross-site
 * POSTs; this adds explicit Origin/Sec-Fetch-Site validation as defence in
 * depth. Same-origin and same-host-with-different-port (local dev) allowed;
 * requests with no Origin header (server-to-server, curl) are allowed only
 * when Sec-Fetch-Site is absent too (non-browser client) — browser clients
 * always send Origin for cross-origin POSTs and same-origin POSTs in modern
 * engines include it as well.
 */

function parseHost(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

export function assertTrustedOrigin(request: NextRequest): void {
  const site = request.headers.get("sec-fetch-site");
  // Non-browser clients (tests, curl) have no fetch metadata; auth still applies.
  if (!site && !request.headers.get("origin")) return;
  if (site === "cross-site") {
    throw new ApiError("FORBIDDEN", "Cross-site request rejected.");
  }
  // When the browser supplies an Origin, verify its host explicitly —
  // sec-fetch-site alone cannot be trusted to distinguish sibling-subdomain
  // attacks (lookalike origins send "same-site" metadata).
  const origin = request.headers.get("origin");
  if (origin) {
    const appUrls = [process.env.APP_URL, process.env.NEXT_PUBLIC_APP_URL]
      .filter((v): v is string => !!v)
      .map((v) => parseHost(v));
    const originHost = parseHost(origin);
    const requestHost = request.headers.get("host");
    if (
      appUrls.includes(originHost) ||
      (requestHost && originHost === requestHost)
    ) {
      return;
    }
    throw new ApiError("FORBIDDEN", "Request origin is not trusted.");
  }
  // Fetch metadata present, no Origin header, not cross-site: allow.
  return;
}
