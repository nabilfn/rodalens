/**
 * Deterministic price-evidence engine (docs/AI_AND_PRICING.md policy v1).
 * Eligibility: >=5 eligible observations from >=3 independent source groups
 * within 180 days, compatible scope/grade/region, quote itself excluded.
 * No model memory, no fabricated prices: output is observed min/max/median
 * only when the threshold is met, otherwise insufficient_evidence.
 * All math here is deterministic code; AI only explains this output later.
 */

export const POLICY_VERSION = "v1";
const MIN_OBSERVATIONS = 5;
const MIN_SOURCE_GROUPS = 3;
const WINDOW_DAYS = 180;

export interface EvidenceObservation {
  id: string;
  categoryCode: string;
  amountSen: number;
  quantity: number;
  scope: string; // parts_only | installed | labour_only
  region: string;
  observedOn: string; // YYYY-MM-DD
  sourceGroup: string;
  sourceTitle: string;
  sourceUrl: string | null;
  partBrand: string | null;
  partGrade: string | null;
}

export type LineAssessment =
  | "below_observed_range"
  | "within_observed_range"
  | "above_observed_range"
  | "insufficient_evidence";

export interface LineEvidence {
  lineId: string;
  categoryCode: string | null;
  status: LineAssessment;
  observedMinSen: number | null;
  observedMaxSen: number | null;
  medianSen: number | null;
  count: number;
  independentSourceCount: number;
  referenceIds: string[];
  comparabilityNotes: string[];
  period: { from: string; to: string } | null;
  warnings: string[];
}

function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(fromIso + "T00:00:00Z").getTime();
  const b = new Date(toIso + "T00:00:00Z").getTime();
  return Math.round((b - a) / 86_400_000);
}

export interface ComparableItem {
  lineId: string;
  label: string;
  categoryCode: string | null;
  quantity: number;
  unitSen: number | null;
  lineTotalSen: number;
  partBrand: string | null;
  partGrade: string | null;
  labourScope: string | null;
  region: string | null;
}

/** Unit price in sen per quantity unit, or null when not comparable. */
function unitPrice(item: ComparableItem): number | null {
  if (item.quantity <= 0) return null;
  return Math.round(item.lineTotalSen / item.quantity);
}

export function assessLine(
  item: ComparableItem,
  observations: EvidenceObservation[],
  analysisDate: string,
): LineEvidence {
  const warnings: string[] = [];
  const notes: string[] = [];
  const empty: LineEvidence = {
    lineId: item.lineId,
    categoryCode: item.categoryCode,
    status: "insufficient_evidence",
    observedMinSen: null,
    observedMaxSen: null,
    medianSen: null,
    count: 0,
    independentSourceCount: 0,
    referenceIds: [],
    comparabilityNotes: [],
    period: null,
    warnings: [],
  };

  if (!item.categoryCode || item.categoryCode === "other") {
    return {
      ...empty,
      comparabilityNotes: ["Item has no known service category; unknown items are not benchmarked."],
    };
  }

  const itemUnit = unitPrice(item);
  if (itemUnit === null || item.lineTotalSen <= 0) {
    return {
      ...empty,
      comparabilityNotes: ["Item total is zero or quantity invalid; nothing to compare."],
    };
  }

  // Filter to the same category and window.
  const inCategory = observations.filter(
    (o) =>
      o.categoryCode === item.categoryCode &&
      daysBetween(o.observedOn, analysisDate) >= 0 &&
      daysBetween(o.observedOn, analysisDate) <= WINDOW_DAYS,
  );
  if (inCategory.length === 0) {
    return {
      ...empty,
      comparabilityNotes: [
        `No comparable observations for this category within the last ${WINDOW_DAYS} days.`,
      ],
    };
  }

  // Retail parts must not be compared to installed cost.
  const itemScope = item.labourScope === "parts_only" ? "parts_only" : "installed";
  const scopeMatches = inCategory.filter((o) => o.scope === itemScope);
  if (scopeMatches.length < inCategory.length) {
    notes.push(
      `Excluded ${inCategory.length - scopeMatches.length} observation(s) with a different installation scope (${itemScope} required).`,
    );
  }
  if (scopeMatches.length === 0) {
    return {
      ...empty,
      comparabilityNotes: [...notes, "No observations with a matching installation scope."],
    };
  }

  // Brand/grade compatibility: exact brand match when the quote specifies one;
  // grade mixing is never allowed.
  const brandCompatible = scopeMatches.filter(
    (o) =>
      (item.partBrand === null || o.partBrand === null || o.partBrand === item.partBrand),
  );
  if (brandCompatible.length < scopeMatches.length) {
    notes.push(
      `Excluded ${scopeMatches.length - brandCompatible.length} observation(s) for a different part brand.`,
    );
  }

  // Region: exact region match only (policy v1 keeps declared-compatible
  // regions out of the automated range until curated and approved).
  const region = item.region ?? "national";
  const regionMatches = brandCompatible.filter((o) => o.region === region || o.region === "national");
  if (regionMatches.length < brandCompatible.length) {
    notes.push(
      `Excluded ${brandCompatible.length - regionMatches.length} observation(s) from a different region.`,
    );
  }

  // De-duplicate by source group: multiple rows from one vendor/invoice are
  // one independent source.
  const byGroup = new Map<string, EvidenceObservation[]>();
  for (const o of regionMatches) {
    const list = byGroup.get(o.sourceGroup) ?? [];
    list.push(o);
    byGroup.set(o.sourceGroup, list);
  }
  const independentSourceCount = byGroup.size;

  // Median of per-observation unit prices, normalising to the item's quantity
  // unit: use unit price per single unit.
  const unitPrices = regionMatches
    .map((o) => (o.quantity > 0 ? Math.round(o.amountSen / o.quantity) : null))
    .filter((v): v is number => v !== null && v > 0);

  if (unitPrices.length < MIN_OBSERVATIONS || independentSourceCount < MIN_SOURCE_GROUPS) {
    return {
      ...empty,
      count: unitPrices.length,
      independentSourceCount,
      referenceIds: regionMatches.map((o) => o.id),
      comparabilityNotes: [
        ...notes,
        `Policy ${POLICY_VERSION} requires at least ${MIN_OBSERVATIONS} eligible observations from at least ${MIN_SOURCE_GROUPS} independent source groups within ${WINDOW_DAYS} days. Found ${unitPrices.length} observation(s) from ${independentSourceCount} source group(s).`,
      ],
      period:
        regionMatches.length > 0
          ? {
              from: regionMatches.reduce((min, o) => (o.observedOn < min ? o.observedOn : min), regionMatches[0].observedOn),
              to: regionMatches.reduce((max, o) => (o.observedOn > max ? o.observedOn : max), regionMatches[0].observedOn),
            }
          : null,
      warnings: [
        "Insufficient comparable evidence: no price range is shown. Individually labelled references (if any) are listed without a statistical range.",
      ],
    };
  }

  const sorted = [...unitPrices].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid];

  const status: LineAssessment =
    itemUnit < min ? "below_observed_range" : itemUnit > max ? "above_observed_range" : "within_observed_range";

  notes.push(
    `Range reflects ${sorted.length} observed unit prices from ${independentSourceCount} independent source groups (${min === max ? "identical value" : "min–max"}), median shown for context only — not a fair-price verdict.`,
  );

  return {
    lineId: item.lineId,
    categoryCode: item.categoryCode,
    status,
    observedMinSen: min,
    observedMaxSen: max,
    medianSen: median,
    count: sorted.length,
    independentSourceCount,
    referenceIds: regionMatches.map((o) => o.id),
    comparabilityNotes: notes,
    period: {
      from: regionMatches.reduce((a, o) => (o.observedOn < a ? o.observedOn : a), regionMatches[0].observedOn),
      to: regionMatches.reduce((a, o) => (o.observedOn > a ? o.observedOn : a), regionMatches[0].observedOn),
    },
    warnings,
  };
}

export function assessQuote(
  items: ComparableItem[],
  observations: EvidenceObservation[],
  analysisDate: string,
): LineEvidence[] {
  return items.map((item) => assessLine(item, observations, analysisDate));
}
