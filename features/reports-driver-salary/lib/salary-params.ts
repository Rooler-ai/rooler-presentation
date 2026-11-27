import { differenceInCalendarDays, subDays } from "date-fns";

import { toIsoDate } from "@/shared/lib/format";

export interface SalaryRange {
  start: Date;
  end: Date;
}

/**
 * The range every request and export of the page takes — both days inclusive.
 * A type alias, not an interface: it is passed where a `Record<string, unknown>`
 * is taken (the export's `filters` / `query.params`).
 */
export type SalaryRangeParams = {
  start_date: string;
  end_date: string;
};

/** The payout grid refuses a longer range. */
export const MAX_PAYOUT_GRID_DAYS = 366;

/** What the page opens on while the URL carries no dates: the last 30 days up to today. */
export const defaultSalaryRange = (now: Date = new Date()): SalaryRange => ({
  start: subDays(now, 30),
  end: now,
});

export const salaryRangeParams = (range: SalaryRange): SalaryRangeParams => ({
  start_date: toIsoDate(range.start),
  end_date: toIsoDate(range.end),
});

/** Days in the range, both ends counted. */
export const salaryRangeDays = (range: SalaryRange): number =>
  differenceInCalendarDays(range.end, range.start) + 1;

export const isPayoutGridRangeTooLong = (range: SalaryRange): boolean =>
  salaryRangeDays(range) > MAX_PAYOUT_GRID_DAYS;

/** `query.params` of the `salary_report` export. */
export const salaryReportExportParams = (range: SalaryRangeParams): SalaryRangeParams => ({
  start_date: range.start_date,
  end_date: range.end_date,
});

/** `query.params` of the `salary_payout` export — one driver's statements. */
export const salaryPayoutExportParams = (
  driverUuid: string,
  range: SalaryRangeParams,
): SalaryRangeParams & { driver_uuid: string } => ({
  driver_uuid: driverUuid,
  start_date: range.start_date,
  end_date: range.end_date,
});

export const SALARY_VIEWS = ["report", "payout"] as const;
export type SalaryView = (typeof SALARY_VIEWS)[number];

/** `?view=` → the tab; anything else is the report. */
export const parseSalaryView = (value: string | null | undefined): SalaryView =>
  value === "payout" ? "payout" : "report";
