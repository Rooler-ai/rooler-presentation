import type { LeaveRequestRead } from "../model/types";

export interface LeaveActionPermissions {
  /** `leave_request:approve` */
  canApprove: boolean;
  /** `offboarding:start` */
  canStartOffboarding: boolean;
  /** `offboarding:read` */
  canReadOffboarding: boolean;
}

export interface LeaveActions {
  decide: boolean;
  end: boolean;
  edit: boolean;
  convert: boolean;
  viewChecklist: boolean;
  openSeparation: boolean;
}

type LeaveActionInput = Pick<
  LeaveRequestRead,
  "status" | "phase" | "return_checklist" | "offboarding_process_uuid"
>;

/**
 * What a row offers. The API sends no `actions[]` for leave, so this reads
 * `status` + `phase` + permissions, mirroring `app/hr/queries/leave_phase.py`:
 * - PATCH: pending or approved, not ended or converted;
 * - end: an approved leave that began;
 * - convert: approved and not converted. The backend also takes an ended leave,
 *   but its default last working day (the day before the leave) would be wrong
 *   for a driver who came back, so it isn't offered there.
 */
export function getLeaveActions(
  request: LeaveActionInput,
  permissions: LeaveActionPermissions,
): LeaveActions {
  const { status, phase } = request;
  const open = phase === "upcoming" || phase === "active";
  return {
    decide: status === "pending" && permissions.canApprove,
    end: phase === "active" && permissions.canApprove,
    edit: permissions.canApprove && (status === "pending" || (status === "approved" && open)),
    convert: permissions.canStartOffboarding && status === "approved" && open,
    viewChecklist: (request.return_checklist?.length ?? 0) > 0,
    openSeparation: Boolean(request.offboarding_process_uuid) && permissions.canReadOffboarding,
  };
}

/** The start can change only before the leave began. */
export function canEditLeaveStart(request: Pick<LeaveRequestRead, "phase" | "activated_at">) {
  return !request.activated_at && request.phase !== "active";
}

/** An active leave whose expected return has passed: it stays active until someone ends it. */
export function isLeavePastDue(
  request: Pick<LeaveRequestRead, "phase" | "end_date">,
  todayIso: string,
) {
  return request.phase === "active" && request.end_date < todayIso;
}
