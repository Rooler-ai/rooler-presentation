import type { ConvertLeaveFormValues, EditLeaveFormValues } from "@/shared/schemas";

import type {
  LeaveConvert,
  LeaveRequestRead,
  LeaveRequestUpdate,
  OffboardingReasonRead,
  ReturnCheck,
} from "../model/types";

/** Failing items first, then the ones not checked yet, then the passed ones. */
export function orderReturnChecklist(items: ReturnCheck[]): ReturnCheck[] {
  const rank = (item: ReturnCheck) => (item.ok === false ? 0 : item.ok == null ? 1 : 2);
  return [...items].sort((a, b) => rank(a) - rank(b));
}

export function hasFailedReturnCheck(items: ReturnCheck[]): boolean {
  return items.some((item) => item.ok === false);
}

export function editLeaveDefaults(request: LeaveRequestRead): EditLeaveFormValues {
  return {
    start_date: request.start_date,
    end_date: request.end_date,
    truck_plan: request.truck_plan ?? "",
    reason: request.reason ?? "",
  };
}

/** Only what changed: the backend reads an explicit null date as a change. */
export function toLeaveUpdate(
  values: EditLeaveFormValues,
  request: LeaveRequestRead,
  canEditStart: boolean,
): LeaveRequestUpdate {
  const body: LeaveRequestUpdate = {};
  if (canEditStart && values.start_date !== request.start_date) body.start_date = values.start_date;
  if (values.end_date !== request.end_date) body.end_date = values.end_date;
  if (values.truck_plan !== (request.truck_plan ?? "")) {
    body.truck_plan = (values.truck_plan || null) as LeaveRequestUpdate["truck_plan"];
  }
  const reason = values.reason.trim();
  if (reason !== (request.reason ?? "").trim()) body.reason = reason || null;
  return body;
}

export const CONVERT_LEAVE_DEFAULTS: ConvertLeaveFormValues = {
  reason_uuid: "",
  reason_note: "",
  template_uuid: "",
  effective_on: "",
  separation_kind: "",
  rehire_eligibility: "",
  eligible_after_on: "",
  last_day_worked: "",
  separation_note: "",
};

type ReasonPreselect = Partial<
  Pick<ConvertLeaveFormValues, "separation_kind" | "rehire_eligibility">
>;

/** The separation details a reason preselects. A reason without them leaves the fields alone. */
export function preselectFromReason(
  reason: Pick<OffboardingReasonRead, "separation_kind" | "rehire_eligible">,
): ReasonPreselect {
  const picked: ReasonPreselect = {};
  if (reason.separation_kind) picked.separation_kind = reason.separation_kind;
  if (reason.rehire_eligible != null) {
    picked.rehire_eligibility = reason.rehire_eligible ? "eligible" : "review";
  }
  return picked;
}

/** Sends only what was filled in; `eligible_after_on` only with `eligible_after`. */
export function toLeaveConvert(values: ConvertLeaveFormValues): LeaveConvert {
  const body: LeaveConvert = { reason_uuid: values.reason_uuid };
  const note = values.reason_note.trim();
  const separationNote = values.separation_note.trim();
  if (note) body.reason_note = note;
  if (values.template_uuid) body.template_uuid = values.template_uuid;
  if (values.effective_on) body.effective_on = values.effective_on;
  if (values.separation_kind) {
    body.separation_kind = values.separation_kind as LeaveConvert["separation_kind"];
  }
  if (values.rehire_eligibility) {
    body.rehire_eligibility = values.rehire_eligibility as LeaveConvert["rehire_eligibility"];
  }
  if (values.rehire_eligibility === "eligible_after" && values.eligible_after_on) {
    body.eligible_after_on = values.eligible_after_on;
  }
  if (values.last_day_worked) body.last_day_worked = values.last_day_worked;
  if (separationNote) body.separation_note = separationNote;
  return body;
}
