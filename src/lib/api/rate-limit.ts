import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { createHash } from "node:crypto";

/**
 * Durable rate limiting: fixed-window counters in Postgres via the
 * `check_rate_limit` security-definer function (migration 0002). Works across
 * serverless instances; in-memory counters would not. Fail-closed: if the
 * enforcement call itself errors, expensive actions are refused rather than
 * allowed through unbounded.
 *
 * Budgets (pilot defaults, documented in docs/AI_AND_PRICING + SECURITY_PRIVACY):
 *  - upload:   10 per user / 15 min, 100 global / 15 min
 *  - extract:   6 per user / 15 min,  40 global / 15 min (AI cost bound)
 *  - confirm:  20 per user / 15 min (state mutations; idempotency already
 *              protects accept/close)
 */

const BUDGETS = {
  upload: { userLimit: 10, globalLimit: 100, windowMinutes: 15 },
  extract: { userLimit: 6, globalLimit: 40, windowMinutes: 15 },
  confirm: { userLimit: 20, globalLimit: 400, windowMinutes: 15 },
} as const;

export type RateBucket = keyof typeof BUDGETS;

export interface RateVerdict {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

async function checkBucket(
  bucket: RateBucket,
  subject: string,
  limit: number,
): Promise<RateVerdict> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("check_rate_limit", {
    p_bucket: bucket,
    p_subject: subject,
    p_limit: limit,
    p_window_minutes: BUDGETS[bucket].windowMinutes,
  });
  if (error) throw new Error(`rate limit enforcement failed: ${error.message}`);
  const row = (data as Array<{ allowed: boolean; retry_after_seconds: number; remaining: number }>)[0];
  return {
    allowed: row.allowed,
    retryAfterSeconds: row.retry_after_seconds,
    remaining: row.remaining,
  };
}

function userHash(userId: string): string {
  // No raw IDs in the limiter table; a salted short hash is sufficient for
  // scoping and avoids PII beyond pseudonymous keys.
  return createHash("sha256").update(`rodalens:${userId}`).digest("hex").slice(0, 24);
}

/**
 * Enforce per-user AND global budgets. Throws 429 with Retry-After on limit.
 * Throws SERVICE_UNAVAILABLE (fail-closed) if enforcement cannot run.
 */
export async function enforceRateLimit(bucket: RateBucket, userId: string): Promise<void> {
  const verdicts: RateVerdict[] = [];
  try {
    verdicts.push(await checkBucket(bucket, `user:${userHash(userId)}`, BUDGETS[bucket].userLimit));
  } catch (error) {
    throw new ApiError(
      "SERVICE_UNAVAILABLE",
      "This action is temporarily unavailable (rate-limit enforcement offline). Please try again shortly.",
    );
  }
  try {
    verdicts.push(await checkBucket(bucket, "global", BUDGETS[bucket].globalLimit));
  } catch {
    throw new ApiError("SERVICE_UNAVAILABLE", "This action is temporarily unavailable. Please try again shortly.");
  }

  const limited = verdicts.find((v) => !v.allowed);
  if (limited) {
    throw new ApiError("RATE_LIMITED", "Too many requests. Please wait a moment and try again.");
  }
}
