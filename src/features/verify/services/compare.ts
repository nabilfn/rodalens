import { createSupabaseServerClient, requireAuthenticatedUser } from "@/lib/supabase/server";
import { ApiError } from "@/lib/api/envelope";
import { z } from "zod";
import { createHash } from "node:crypto";
import type { ReconciliationRow, QuoteRow } from "@/types/database";

/**
 * F02 Compare — side-by-side comparison of 2–4 quotations for the same
 * vehicle. Comparison is separate from repair acceptance: it never mutates
 * quotes, sessions or accepted snapshots. Matching reuses the deterministic
 * reconciliation primitives (stable identity + compatibility), and user-
 * reviewed mappings are persisted with provenance.
 *
 * A quotation is only comparable after it is CONFIRMED with reconciled totals
 * (enforced by the confirm endpoint). Drafts are excluded.
 */

export const COMPARISON_MAX_QUOTES = 4;

export const comparisonInputSchema = z
  .object({
    vehicleId: z.string().uuid(),
    purpose: z.string().trim().min(1).max(120),
    quoteIds: z.array(z.string().uuid()).min(2).max(COMPARISON_MAX_QUOTES),
  })
  .strict();
export type CreateComparisonInput = z.infer<typeof comparisonInputSchema>;

export interface ComparedLine {
  label: string;
  categoryCode: string | null;
  quantity: number;
  unitSen: number | null;
  lineTotalSen: number;
  partBrand: string | null;
  partNumber: string | null;
  labourScope: string | null;
}

export interface ComparisonRow1 {
  quoteId: string;
  version: number;
  workshopLabel: string | null;
  quotedTotalSen: number;
  adjustmentSen: number;
  lines: ComparedLine[];
}

export interface ItemMatch {
  key: string;
  displayName: string;
  /** quoteId → line, when that quote contains the matched item */
  perQuote: Record<string, ComparedLine | null>;
  ambiguity: "clear" | "ambiguous";
  reason: string;
}

export interface ComparisonResult {
  id: string;
  vehicleId: string;
  purpose: string;
  quotes: ComparisonRow1[];
  matches: ItemMatch[];
  unmatched: Record<string, ComparedLine[]>; // quoteId → lines with no match
  totalDeltaSen: Record<string, number>;     // quoteId → delta vs cheapest comparable
  cheapestQuoteId: string;                    // lowest total; no recommendation implied
  scopeWarning: string | null;
}

function normalise(line: ComparedLine): string {
  if (line.partNumber) return `pn:${line.partNumber.toLowerCase().replace(/\s+/g, "")}`;
  return `lbl:${line.label.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim()}`;
}

function compatible(a: ComparedLine, b: ComparedLine): boolean {
  if (a.categoryCode && b.categoryCode && a.categoryCode !== b.categoryCode) return false;
  if (a.partBrand && b.partBrand && a.partBrand.toLowerCase() !== b.partBrand.toLowerCase()) return false;
  if (a.labourScope && b.labourScope && a.labourScope !== b.labourScope) return false;
  return true;
}

export async function createComparison(input: CreateComparisonInput): Promise<ComparisonResult> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();

  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("id, owner_id")
    .eq("id", input.vehicleId)
    .maybeSingle();
  if (!vehicle || vehicle.owner_id !== user.id) throw new ApiError("NOT_FOUND", "Vehicle not found.");

  if (new Set(input.quoteIds).size !== input.quoteIds.length) {
    throw new ApiError("VALIDATION_ERROR", "Duplicate quotation in the comparison.", { quoteIds: "duplicates" });
  }

  // Load confirmed quotes for this vehicle only.
  const { data: quotesRaw } = await supabase
    .from("quotes")
    .select("id, owner_id, session_id, version, state, total_sen, adjustment_sen, created_at")
    .in("id", input.quoteIds);
  const quotes = ((quotesRaw ?? []) as Array<QuoteRow & { session_id: string }>).filter(
    (q) => q.owner_id === user.id && q.state === "confirmed",
  );

  // Verify each quote belongs to a session of this vehicle.
  const sessionIds = [...new Set(quotes.map((q) => q.session_id))];
  const { data: sessions } = await supabase
    .from("repair_sessions")
    .select("id, vehicle_id, owner_id")
    .in("id", sessionIds);
  const vehicleSessions = new Set(
    ((sessions ?? []) as Array<{ id: string; vehicle_id: string; owner_id: string }>)
      .filter((s) => s.vehicle_id === input.vehicleId && s.owner_id === user.id)
      .map((s) => s.id),
  );

  const usable = quotes.filter((q) => vehicleSessions.has(q.session_id));
  if (usable.length < 2) {
    throw new ApiError(
      "VALIDATION_ERROR",
      "At least two confirmed quotations for this vehicle are required to compare.",
      { quoteIds: "need_two_confirmed_same_vehicle" },
    );
  }

  // Load lines per quote.
  const { data: linesRaw } = await supabase
    .from("quote_lines")
    .select("quote_id, label, category_code, quantity, unit_sen, line_total_sen, part_brand, part_number, labour_scope")
    .in("quote_id", usable.map((q) => q.id));
  const linesByQuote = new Map<string, ComparedLine[]>();
  for (const l of (linesRaw ?? []) as Array<Record<string, unknown>>) {
    const arr = linesByQuote.get(l.quote_id as string) ?? [];
    arr.push({
      label: l.label as string,
      categoryCode: (l.category_code as string | null) ?? null,
      quantity: Number(l.quantity),
      unitSen: (l.unit_sen as number | null) ?? null,
      lineTotalSen: l.line_total_sen as number,
      partBrand: (l.part_brand as string | null) ?? null,
      partNumber: (l.part_number as string | null) ?? null,
      labourScope: (l.labour_scope as string | null) ?? null,
    });
    linesByQuote.set(l.quote_id as string, arr);
  }

  // Workshop labels: owner-supplied via session.workshop_label (optional).
  const { data: sessionLabels } = await supabase
    .from("repair_sessions")
    .select("id, workshop_label")
    .in("id", sessionIds);
  const labelBySession = new Map(
    ((sessionLabels ?? []) as Array<{ id: string; workshop_label: string | null }>).map((s) => [s.id, s.workshop_label]),
  );

  const comparisonQuotes: ComparisonRow1[] = usable.map((q) => ({
    quoteId: q.id,
    version: q.version,
    workshopLabel: labelBySession.get(q.session_id) ?? null,
    quotedTotalSen: q.total_sen,
    adjustmentSen: q.adjustment_sen,
    lines: linesByQuote.get(q.id) ?? [],
  }));

  // Deterministic item matching across quotes (stable identity per quote line,
  // one bucket per identity; ambiguous when incompatible rows share identity).
  const buckets = new Map<string, { name: string; perQuote: Record<string, ComparedLine | null>; compatibleAll: boolean; reason: string }>();
  for (const q of comparisonQuotes) {
    for (const line of q.lines) {
      const key = normalise(line);
      const bucket = buckets.get(key);
      if (!bucket) {
        buckets.set(key, {
          name: line.label,
          perQuote: { [q.quoteId]: line },
          compatibleAll: true,
          reason: "Matched by " + (line.partNumber ? "part number" : "normalised description"),
        });
      } else {
        const existing = Object.values(bucket.perQuote).find(Boolean);
        if (existing && !compatible(existing, line)) {
          bucket.compatibleAll = false;
          bucket.reason = "Same identity but different category/brand/scope — review manually";
        }
        bucket.perQuote[q.quoteId] = line;
      }
    }
  }

  const matches: ItemMatch[] = [];
  const unmatched: Record<string, ComparedLine[]> = {};
  for (const q of comparisonQuotes) unmatched[q.quoteId] = [];

  for (const [key, bucket] of buckets) {
    const quotesWithItem = Object.values(bucket.perQuote).filter(Boolean).length;
    if (quotesWithItem >= 2) {
      matches.push({
        key,
        displayName: bucket.name,
        perQuote: bucket.perQuote,
        ambiguity: bucket.compatibleAll ? "clear" : "ambiguous",
        reason: bucket.reason,
      });
    } else {
      const only = Object.entries(bucket.perQuote).find(([, v]) => v !== null);
      if (only && only[1]) unmatched[only[0]].push(only[1]);
    }
  }
  // Quotes in the comparison but with lines not bucketed at all are already in unmatched.
  for (const q of comparisonQuotes) {
    const present = new Set((q.lines).map((l) => normalise(l)));
    unmatched[q.quoteId] = unmatched[q.quoteId].filter((l) => present.has(normalise(l)));
  }

  // Cheapest by quoted total — displayed as fact, never a recommendation.
  const cheapest = [...comparisonQuotes].sort((a, b) => a.quotedTotalSen - b.quotedTotalSen)[0];
  const totalDeltaSen: Record<string, number> = {};
  for (const q of comparisonQuotes) totalDeltaSen[q.quoteId] = q.quotedTotalSen - cheapest.quotedTotalSen;

  // Scope warning when labour scopes differ across matched items.
  const scopes = new Set<string>();
  for (const m of matches) {
    for (const line of Object.values(m.perQuote)) {
      if (line?.labourScope) scopes.add(line.labourScope);
    }
  }
  const scopeWarning = scopes.size > 1
    ? "Quotations mix installation scopes (e.g. parts-only vs installed) — totals are not directly comparable."
    : null;

  // Persist the comparison (owner/vehicle/purpose/quotes/input hash) for history.
  const inputHash = createHash("sha256").update(JSON.stringify({ quoteIds: [...usable.map((q) => q.id)].sort(), purpose: input.purpose })).digest("hex");
  const { data: saved, error } = await supabase
    .from("comparisons")
    .insert({
      owner_id: user.id,
      vehicle_id: input.vehicleId,
      purpose: input.purpose,
      quote_ids: usable.map((q) => q.id),
      input_hash: inputHash,
      result_json: { quotes: comparisonQuotes, matches, unmatched, totalDeltaSen, cheapestQuoteId: cheapest.quoteId, scopeWarning },
    })
    .select("id")
    .single();
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not save the comparison.");

  return {
    id: saved.id as string,
    vehicleId: input.vehicleId,
    purpose: input.purpose,
    quotes: comparisonQuotes,
    matches,
    unmatched,
    totalDeltaSen,
    cheapestQuoteId: cheapest.quoteId,
    scopeWarning,
  };
}

export async function listComparisons(vehicleId?: string): Promise<Array<{ id: string; purpose: string; quoteCount: number; createdAt: string }>> {
  const user = await requireAuthenticatedUser();
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("comparisons")
    .select("id, vehicle_id, purpose, quote_ids, created_at")
    .order("created_at", { ascending: false });
  if (vehicleId) query = query.eq("vehicle_id", vehicleId);
  const { data, error } = await query;
  if (error) throw new ApiError("INTERNAL_ERROR", "Could not load comparisons.");
  const rows = (data ?? []) as Array<{ id: string; vehicle_id: string; purpose: string; quote_ids: string[]; created_at: string }>;
  const { data: ownVehicles } = await supabase.from("vehicles").select("id");
  const ownIds = new Set(((ownVehicles ?? []) as Array<{ id: string }>).map((v) => v.id));
  return rows
    .filter((r) => ownIds.has(r.vehicle_id))
    .map((r) => ({ id: r.id, purpose: r.purpose, quoteCount: r.quote_ids.length, createdAt: r.created_at }));
}
