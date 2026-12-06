import type { SessionStatus } from "@/lib/validation/contracts";

/**
 * Repair session state machine (INTEGRATION_CONTRACT state transitions).
 * Pure logic; the service layer wraps it with ownership checks and
 * transactions. `cancelled` allowed from draft/quoted/approved with a reason
 * before work starts. After work starts, issues are recorded rather than
 * history erased.
 */

const ALLOWED_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  draft: ["quoted", "cancelled"],
  quoted: ["approved", "in_progress", "cancelled"],
  approved: ["in_progress", "cancelled"],
  in_progress: ["work_completed"],
  work_completed: ["reconciled"],
  reconciled: ["closed"],
  closed: [],
  cancelled: [],
};

export class InvalidTransitionError extends Error {
  constructor(
    public from: SessionStatus,
    public to: SessionStatus,
  ) {
    super(`Cannot transition a session from "${from}" to "${to}".`);
    this.name = "InvalidTransitionError";
  }
}

export function canTransition(from: SessionStatus, to: SessionStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertTransition(from: SessionStatus, to: SessionStatus): void {
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);
}

/** Transitions that terminate a session before work starts. */
export function isPreWorkStatus(status: SessionStatus): boolean {
  return status === "draft" || status === "quoted" || status === "approved";
}
