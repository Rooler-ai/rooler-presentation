import type {
  PTIAIConcernCategory,
  PTIOccurrenceStatus,
  PTIScheduleType,
  PTIStepAppliesTo,
  PTIStepOutcome,
  PTIStepResponseType,
} from "./types";

export const APPLIES_TO_LABELS: Record<PTIStepAppliesTo, string> = {
  truck: "Truck",
  trailer: "Trailer",
  both: "Truck & Trailer",
  general: "General",
};

export const RESPONSE_TYPE_LABELS: Record<PTIStepResponseType, string> = {
  pass_fail: "Pass / Fail",
  photo: "Photo",
  text: "Text",
  number: "Number",
  /* The driver's coordinates at the step, not a place they type. */
  location: "Location",
};

export const APPLIES_TO_OPTIONS = Object.entries(APPLIES_TO_LABELS) as [PTIStepAppliesTo, string][];

export const RESPONSE_TYPE_OPTIONS = Object.entries(RESPONSE_TYPE_LABELS) as [
  PTIStepResponseType,
  string,
][];

/** Response types that collect photos — gate the min/max photo fields. */
export const PHOTO_CAPABLE_RESPONSE_TYPES: PTIStepResponseType[] = ["photo", "pass_fail"];

export const SCHEDULE_TYPE_LABELS: Record<PTIScheduleType, string> = {
  one_time: "One-time",
  recurring: "Recurring",
};

export const OCCURRENCE_STATUS_LABELS: Record<PTIOccurrenceStatus, string> = {
  pending: "Pending",
  in_progress: "In progress",
  submitted: "Submitted",
  approved: "Approved",
  rejected: "Rejected",
};

export const OCCURRENCE_STATUS_OPTIONS = Object.entries(OCCURRENCE_STATUS_LABELS) as [
  PTIOccurrenceStatus,
  string,
][];

/** What kind of problem an AI review concern is flagging — see `PTIAIConcern.category`. */
export const CONCERN_CATEGORY_LABELS: Record<PTIAIConcernCategory, string> = {
  photo_mismatch: "Photo mismatch",
  vehicle_defect: "Vehicle defect",
  inconsistent_answer: "Inconsistent answer",
  other: "Other",
};

export const STEP_OUTCOME_LABELS: Record<PTIStepOutcome, string> = {
  pass: "Pass",
  fail: "Fail",
  na: "N/A",
};

/** Weekday index → short label. Backend convention: 0=Mon … 6=Sun. */
export const WEEKDAYS: { value: number; short: string }[] = [
  { value: 0, short: "Mon" },
  { value: 1, short: "Tue" },
  { value: 2, short: "Wed" },
  { value: 3, short: "Thu" },
  { value: 4, short: "Fri" },
  { value: 5, short: "Sat" },
  { value: 6, short: "Sun" },
];
