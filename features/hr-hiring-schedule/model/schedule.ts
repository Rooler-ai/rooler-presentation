/**
 * The company-wide hiring schedule (`GET /hr/hiring/events`, guide 02b): every case's
 * orientations and road tests in a date range, soonest first.
 */

/** The backend refuses a wider window (422). Counted inclusively: `from` and `to` both in. */
export const MAX_SCHEDULE_RANGE_DAYS = 92;

/** Default window — today − 7 → today + 30 (the endpoint's own default). */
export const DEFAULT_SCHEDULE_DAYS_BACK = 7;
export const DEFAULT_SCHEDULE_DAYS_AHEAD = 30;

export type ScheduleStepFilter = "all" | "orientation" | "road_test";

export const SCHEDULE_STEP_FILTERS: readonly { value: ScheduleStepFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "orientation", label: "Orientation" },
  { value: "road_test", label: "Road test" },
];

export const SCHEDULE_STEP_LABELS: Record<string, string> = {
  orientation: "Orientation",
  road_test: "Road test",
};

/** `EventRead.state` values (the `?state=` filter), in the order the filter lists them. */
export const SCHEDULE_EVENT_STATES: readonly { value: string; label: string }[] = [
  { value: "scheduled", label: "Scheduled" },
  { value: "overdue", label: "Needs outcome" },
  { value: "passed", label: "Passed" },
  { value: "attended", label: "Attended" },
  { value: "partial", label: "Partial" },
  { value: "failed", label: "Failed" },
  { value: "no_show", label: "No-show" },
  { value: "waived", label: "Waived" },
  { value: "cancelled", label: "Cancelled" },
  { value: "rescheduled", label: "Rescheduled" },
];

/**
 * State → pill text colour (the label is the backend's `state_label`). Same palette
 * as the candidate page's event pill, which lives in another dev's feature slice.
 */
export const SCHEDULE_STATE_CLASS: Record<string, string> = {
  scheduled: "text-primary",
  overdue: "text-accent-orange",
  passed: "text-accent-green",
  attended: "text-accent-green",
  waived: "text-accent-green",
  partial: "text-accent-orange",
  failed: "text-accent-red",
  no_show: "text-accent-red",
  cancelled: "text-label-tertiary",
  rescheduled: "text-label-tertiary",
};

/** URL params the page keeps its filters in. */
export const SCHEDULE_PARAMS = {
  from: "from",
  to: "to",
  step: "step",
  state: "state",
} as const;

export interface ScheduleRange {
  /** `YYYY-MM-DD`. */
  from: string;
  /** `YYYY-MM-DD`. */
  to: string;
}
