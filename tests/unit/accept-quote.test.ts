import { describe, it, expect, vi, beforeEach } from "vitest";
import { sharedMock, type Row } from "./helpers/supabase-mock";

vi.mock("@/lib/supabase/server", () => sharedMock());

import { acceptQuote, transitionSession } from "@/features/repair/services/sessions";
import { ApiError } from "@/lib/api/envelope";

const OWNER = "singleton-owner";
const nowIso = "2026-12-06T00:00:00Z";

let snapshotCounter = 0;

function baseTables(): Record<string, Row[]> {
  return {
    vehicles: [{ id: "v-1", owner_id: OWNER }],
    repair_sessions: [{
      id: "s-1", owner_id: OWNER, vehicle_id: "v-1", status: "quoted",
      title: "Test session", workshop_label: null, active_quote_id: "q-1",
      accepted_quote_id: null, accepted_snapshot_id: null, close_reason: null,
      created_at: nowIso, updated_at: nowIso,
    }],
    quotes: [{
      id: "q-1", owner_id: OWNER, session_id: "s-1", document_id: null,
      version: 1, state: "confirmed", total_sen: 20000, adjustment_sen: 0,
      currency: "MYR", source: "manual", created_at: nowIso, updated_at: nowIso,
    }],
    quote_lines: [
      { id: "l-1", owner_id: OWNER, quote_id: "q-1", label: "Engine oil", quantity: 1, unit_sen: 12000, line_total_sen: 12000 },
      { id: "l-2", owner_id: OWNER, quote_id: "q-1", label: "Oil filter", quantity: 1, unit_sen: 8000, line_total_sen: 8000 },
    ],
    operation_requests: [],
  };
}

function acceptInput(overrides: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    quoteId: "q-1",
    selectedLineIds: ["l-1"],
    adjustmentSen: 0,
    expectedStatus: "quoted",
    idempotencyKey: "idem-1",
    expectedAcceptedSnapshotId: null,
    ...overrides,
  };
}

describe("acceptQuote (acceptance R1)", () => {
  beforeEach(() => {
    snapshotCounter = 0;
    sharedMock().__setTables(baseTables());
    // Patch insert to generate snapshot ids deterministically
  });

  it("creates an immutable snapshot with only selected lines", async () => {
    const { snapshotId } = await acceptQuote("s-1", acceptInput() as never);
    expect(snapshotId).toBeTruthy();
    const snapshot = sharedMock().__inserted["approval_snapshots"]?.[0];
    expect(snapshot).toBeTruthy();
    const lines = snapshot!.accepted_lines_json as Array<Record<string, unknown>>;
    expect(lines).toHaveLength(1);
    expect(lines[0].lineId).toBe("l-1");
    expect(snapshot!.accepted_total_sen).toBe(12000);
    expect(snapshot!.recorded_by_owner).toBe(true);
    expect(snapshot!.supersedes_snapshot_id).toBeNull();
  });

  it("rejects selected lines from another quote", async () => {
    await expect(
      acceptQuote("s-1", acceptInput({ selectedLineIds: ["other-line"] }) as never),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "VALIDATION_ERROR");
  });

  it("rejects stale expectedStatus with conflict", async () => {
    sharedMock().__setTables({
      ...baseTables(),
      repair_sessions: [{ ...(baseTables().repair_sessions[0] as Row), status: "in_progress" }],
    });
    await expect(
      acceptQuote("s-1", acceptInput() as never),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "CONFLICT");
  });

  it("conflicts when a different snapshot already exists (expectedAcceptedSnapshotId mismatch)", async () => {
    sharedMock().__setTables({
      ...baseTables(),
      repair_sessions: [{
        ...(baseTables().repair_sessions[0] as Row),
        accepted_snapshot_id: "snap-old",
        accepted_quote_id: "q-1",
        status: "approved",
      }],
    });
    await expect(
      acceptQuote("s-1", acceptInput({ expectedStatus: "approved" }) as never),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "CONFLICT");
  });

  it("cross-owner session is not found", async () => {
    const t = baseTables();
    (t.repair_sessions[0] as Row).owner_id = "someone-else";
    sharedMock().__setTables(t);
    await expect(
      acceptQuote("s-1", acceptInput() as never),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "NOT_FOUND");
  });
});

describe("transitionSession (acceptance R2)", () => {
  beforeEach(() => sharedMock().__setTables(baseTables()));

  it("quoted → approved succeeds", async () => {
    const session = await transitionSession("s-1", "approved", "quoted");
    expect(session.status).toBe("approved");
  });

  it("stale expected status returns conflict with current status", async () => {
    sharedMock().__setTables({
      ...baseTables(),
      repair_sessions: [{ ...(baseTables().repair_sessions[0] as Row), status: "in_progress" }],
    });
    try {
      await transitionSession("s-1", "work_completed", "quoted");
      expect.fail("should throw");
    } catch (e) {
      expect((e as ApiError).code).toBe("CONFLICT");
      expect((e as ApiError).fields?.currentStatus).toBe("in_progress");
    }
  });

  it("cancellation after work started is rejected", async () => {
    sharedMock().__setTables({
      ...baseTables(),
      repair_sessions: [{ ...(baseTables().repair_sessions[0] as Row), status: "in_progress" }],
    });
    await expect(
      transitionSession("s-1", "cancelled", "in_progress", "changed my mind"),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "CONFLICT");
  });

  it("cancellation requires a reason", async () => {
    await expect(
      transitionSession("s-1", "cancelled", "quoted", null),
    ).rejects.toSatisfy((e: unknown) => e instanceof ApiError && e.code === "VALIDATION_ERROR");
  });
});
