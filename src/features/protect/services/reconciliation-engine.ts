/**
 * Deterministic invoice-to-snapshot reconciliation (INTEGRATION_CONTRACT).
 * Match one-to-one by stable identifier where available, otherwise unique
 * normalised category/description + compatible brand/unit/scope. Never map
 * one invoice line to multiple approved lines in P0; multiple plausible
 * matches are `ambiguous` until explicitly reviewed. No silent fuzzy matches.
 */

export type MatchKind = "matched" | "changed" | "removed" | "added" | "ambiguous";

export interface RecLine {
  lineId: string;
  label: string;
  quantity: number;
  unitSen: number | null;
  lineTotalSen: number;
  categoryCode: string | null;
  partBrand: string | null;
  partNumber: string | null;
  labourScope: string | null;
  sourceLocator?: string | null;
}

export interface RecMatch {
  kind: MatchKind;
  snapshotLineId: string | null;
  invoiceLineId: string | null;
  /** Copy of each side's key facts for display; originals preserved. */
  snapshotLine: RecLine | null;
  invoiceLine: RecLine | null;
  /** Signed delta for changed matches: invoice minus snapshot, in sen. */
  deltaSen: number | null;
  reason: string;
}

export interface ReconciliationResult {
  approvedTotalSen: number;
  invoiceTotalSen: number;
  approvedAdjustmentSen: number;
  invoiceAdjustmentSen: number;
  deltaSen: number;
  matches: RecMatch[];
  warnings: string[];
}

function normaliseLabel(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Stable identity: part number when present, else normalised label. */
function stableKey(line: RecLine): string {
  if (line.partNumber) return `pn:${line.partNumber.toLowerCase().replace(/\s+/g, "")}`;
  return `lbl:${normaliseLabel(line.label)}`;
}

function linesCompatible(a: RecLine, b: RecLine): boolean {
  if (a.categoryCode !== null && b.categoryCode !== null && a.categoryCode !== b.categoryCode) return false;
  if (a.partBrand && b.partBrand && a.partBrand.toLowerCase() !== b.partBrand.toLowerCase()) return false;
  if (a.labourScope && b.labourScope && a.labourScope !== b.labourScope) return false;
  return true;
}

export function reconcile(
  snapshotLines: RecLine[],
  invoiceLines: RecLine[],
  approvedTotalSen: number,
  invoiceTotalSen: number,
  approvedAdjustmentSen: number,
  invoiceAdjustmentSen: number,
): ReconciliationResult {
  const warnings: string[] = [];
  const matches: RecMatch[] = [];

  // 1. Exact stable-key matches (unique on both sides).
  const snapKeys = new Map<string, RecLine[]>();
  for (const l of snapshotLines) {
    const list = snapKeys.get(stableKey(l)) ?? [];
    list.push(l);
    snapKeys.set(stableKey(l), list);
  }
  const invKeys = new Map<string, RecLine[]>();
  for (const l of invoiceLines) {
    const list = invKeys.get(stableKey(l)) ?? [];
    list.push(l);
    invKeys.set(stableKey(l), list);
  }

  const consumedSnap = new Set<string>();
  const consumedInv = new Set<string>();

  // Duplicate keys are ambiguous by definition (cannot map one-to-many).
  for (const [key, snaps] of snapKeys) {
    const invs = invKeys.get(key) ?? [];
    if (snaps.length > 1 && invs.length > 0) {
      for (const s of snaps) {
        matches.push({
          kind: "ambiguous",
          snapshotLineId: s.lineId,
          invoiceLineId: null,
          snapshotLine: s,
          invoiceLine: null,
          deltaSen: null,
          reason: `Multiple approved lines share the identity "${key}"; one-to-one mapping requires explicit review.`,
        });
        consumedSnap.add(s.lineId);
      }
      for (const i of invs) consumedInv.add(i.lineId);
    }
  }
  for (const [key, invs] of invKeys) {
    const snaps = snapKeys.get(key) ?? [];
    if (invs.length > 1 && snaps.length > 0 && snaps.every((s) => !consumedSnap.has(s.lineId) || matches.some((m) => m.snapshotLineId === s.lineId && m.kind === "matched"))) {
      // handled above when both sides duplicate; only invoice-side duplicates here
    }
  }
  // Invoice-side duplicates with unique approved counterpart:
  for (const [key, invs] of invKeys) {
    if (invs.length > 1 && (snapKeys.get(key) ?? []).length === 1) {
      const s = snapKeys.get(key)![0];
      if (!consumedSnap.has(s.lineId)) {
        matches.push({
          kind: "ambiguous",
          snapshotLineId: s.lineId,
          invoiceLineId: null,
          snapshotLine: s,
          invoiceLine: null,
          deltaSen: null,
          reason: `Multiple invoice lines match one approved line ("${key}"); explicit review required before confirmation.`,
        });
        consumedSnap.add(s.lineId);
        for (const i of invs) consumedInv.add(i.lineId);
      }
    }
  }

  // 2. Unique one-to-one stable-key matches.
  for (const [key, snaps] of snapKeys) {
    const invs = invKeys.get(key) ?? [];
    if (snaps.length === 1 && invs.length === 1) {
      const s = snaps[0];
      const i = invs[0];
      if (consumedSnap.has(s.lineId) || consumedInv.has(i.lineId)) continue;
      consumedSnap.add(s.lineId);
      consumedInv.add(i.lineId);
      if (!linesCompatible(s, i)) {
        // Identity matches but attributes differ: ambiguous, never silent.
        matches.push({
          kind: "ambiguous",
          snapshotLineId: s.lineId,
          invoiceLineId: i.lineId,
          snapshotLine: s,
          invoiceLine: i,
          deltaSen: null,
          reason: "Same identity but different category/brand/scope. Confirm manually.",
        });
        continue;
      }
      // Identical only when quantity, unit price and total all agree;
      // line totals are authoritative (unit price may be per unlike units).
      const identical =
        s.quantity === i.quantity &&
        s.lineTotalSen === i.lineTotalSen &&
        (s.unitSen === null || i.unitSen === null || s.unitSen === i.unitSen);
      matches.push({
        kind: identical ? "matched" : "changed",
        snapshotLineId: s.lineId,
        invoiceLineId: i.lineId,
        snapshotLine: s,
        invoiceLine: i,
        deltaSen: i.lineTotalSen - s.lineTotalSen,
        reason: identical
          ? "Exact match on identity, quantity and amount."
          : "Same item with changed quantity or price.",
      });
    }
  }

  // 3. Remaining unmatched → removed/added.
  for (const s of snapshotLines) {
    if (!consumedSnap.has(s.lineId)) {
      matches.push({
        kind: "removed",
        snapshotLineId: s.lineId,
        invoiceLineId: null,
        snapshotLine: s,
        invoiceLine: null,
        deltaSen: null,
        reason: "Approved item does not appear on the final invoice.",
      });
    }
  }
  for (const i of invoiceLines) {
    if (!consumedInv.has(i.lineId)) {
      matches.push({
        kind: "added",
        snapshotLineId: null,
        invoiceLineId: i.lineId,
        snapshotLine: null,
        invoiceLine: i,
        deltaSen: null,
        reason: "Charged on the final invoice but not in the accepted quotation.",
      });
    }
  }

  const deltaSen = invoiceTotalSen - approvedTotalSen;

  if (matches.some((m) => m.kind === "added")) {
    warnings.push(
      "Added charges exist. These are flagged for clarification — additional work may be legitimate; confirm what was actually agreed and performed.",
    );
  }
  const changedTotal = matches
    .filter((m) => m.kind === "changed")
    .reduce((acc, m) => acc + (m.deltaSen ?? 0), 0);
  const addedTotal = matches
    .filter((m) => m.kind === "added")
    .reduce((acc, m) => acc + m.invoiceLine!.lineTotalSen, 0);
  const removedTotal = matches
    .filter((m) => m.kind === "removed")
    .reduce((acc, m) => acc + m.snapshotLine!.lineTotalSen, 0);
  const accounted = changedTotal + addedTotal - removedTotal + (invoiceAdjustmentSen - approvedAdjustmentSen);
  if (accounted !== deltaSen) {
    warnings.push(
      "Line-level differences do not fully explain the net difference (adjustments may account for the remainder). Review adjustments before confirming.",
    );
  }

  return {
    approvedTotalSen,
    invoiceTotalSen,
    approvedAdjustmentSen,
    invoiceAdjustmentSen,
    deltaSen,
    matches,
    warnings,
  };
}
