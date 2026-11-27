import type {
  SafetyViolationsListViolationsBasic,
  SafetyViolationsListViolationsUnitKind,
} from "@/shared/api/generated/models";

import type { ViolationCalendar } from "../lib/violation-calendar";

/** The table card's three views — `group_by=code | inspection | none`. */
export type ViolationView = "code" | "inspection" | "none";

export const VIOLATION_VIEW_LABELS: Record<ViolationView, string> = {
  code: "By code",
  inspection: "By inspection",
  none: "Every violation",
};

/** A BASIC card filter value (`none` = the "Not scored by SMS" card). */
export type ViolationBasicFilter = NonNullable<SafetyViolationsListViolationsBasic>;

export type ViolationUnitKind = NonNullable<SafetyViolationsListViolationsUnitKind>;

/** The table filters — the header's month or year, the BASIC card, the unit select and the search box. */
export interface ViolationTableFilters {
  calendar: ViolationCalendar;
  basic: ViolationBasicFilter | null;
  unitKind: ViolationUnitKind | null;
  search: string;
}

/** "Every violation" page size. */
export const VIOLATIONS_PAGE_SIZE = 50;
