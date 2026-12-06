import { describe, it, expect } from "vitest";
import { canTransition, assertTransition, InvalidTransitionError, isPreWorkStatus } from "@/features/repair/services/state-machine";

describe("repair session state machine", () => {
  it("allows the documented happy path", () => {
    expect(canTransition("draft", "quoted")).toBe(true);
    expect(canTransition("quoted", "approved")).toBe(true);
    expect(canTransition("approved", "in_progress")).toBe(true);
    expect(canTransition("in_progress", "work_completed")).toBe(true);
    expect(canTransition("work_completed", "reconciled")).toBe(true);
    expect(canTransition("reconciled", "closed")).toBe(true);
  });

  it("allows cancellation only before work starts", () => {
    expect(canTransition("draft", "cancelled")).toBe(true);
    expect(canTransition("quoted", "cancelled")).toBe(true);
    expect(canTransition("approved", "cancelled")).toBe(true);
    expect(canTransition("in_progress", "cancelled")).toBe(false);
    expect(canTransition("work_completed", "cancelled")).toBe(false);
    expect(canTransition("closed", "cancelled")).toBe(false);
  });

  it("rejects regression and skipping", () => {
    expect(canTransition("approved", "quoted")).toBe(false);
    expect(canTransition("closed", "draft")).toBe(false);
    expect(canTransition("draft", "approved")).toBe(false);
    expect(canTransition("quoted", "reconciled")).toBe(false);
    expect(canTransition("reconciled", "in_progress")).toBe(false);
  });

  it("assertTransition throws with from/to context", () => {
    expect(() => assertTransition("closed", "quoted")).toThrow(InvalidTransitionError);
    try {
      assertTransition("closed", "quoted");
    } catch (e) {
      expect((e as InvalidTransitionError).from).toBe("closed");
      expect((e as InvalidTransitionError).to).toBe("quoted");
    }
  });

  it("pre-work statuses match cancellation rules", () => {
    expect(isPreWorkStatus("draft")).toBe(true);
    expect(isPreWorkStatus("quoted")).toBe(true);
    expect(isPreWorkStatus("approved")).toBe(true);
    expect(isPreWorkStatus("in_progress")).toBe(false);
  });
});
