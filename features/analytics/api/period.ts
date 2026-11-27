import { addDays, differenceInCalendarDays } from "date-fns";

import { parseIsoDate, toIsoDate } from "@/shared/lib/format";
import type { AnalyticsRangeParams } from "../model/types";

/** Local today as `yyyy-mm-dd` — ISO day strings compare as dates. */
export const todayIso = (): string => toIsoDate(new Date());

/**
 * The part of a range that has already happened. The default period is the
 * whole calendar week, so on a Thursday it runs three days into days that
 * hold nothing yet; the "vs previous period" baseline must not be a full
 * week against those four. A range wholly in the future is left alone.
 */
export const elapsedRangeParams = (
  params: AnalyticsRangeParams,
  today: string = todayIso(),
): AnalyticsRangeParams =>
  params.rangeEnd > today && params.rangeStart <= today ? { ...params, rangeEnd: today } : params;

/** `true` when the range runs past today — the figures are "to date". */
export const isRangeToDate = (params: AnalyticsRangeParams, today: string = todayIso()): boolean =>
  params.rangeEnd > today && params.rangeStart <= today;

/**
 * The preceding period of the same ELAPSED length, immediately before the
 * range — feeds every "vs previous period" trend. Thursday of this week
 * (Mon–Thu so far) compares against last week's Mon–Thu, not its Mon–Sun.
 */
export const previousRangeParams = (
  params: AnalyticsRangeParams,
  today: string = todayIso(),
): AnalyticsRangeParams => {
  const elapsed = elapsedRangeParams(params, today);
  const start = parseIsoDate(elapsed.rangeStart);
  const end = parseIsoDate(elapsed.rangeEnd);
  if (!start || !end) return params;
  const spanDays = differenceInCalendarDays(end, start) + 1;
  return {
    ...params,
    rangeStart: toIsoDate(addDays(start, -spanDays)),
    rangeEnd: toIsoDate(addDays(start, -1)),
  };
};
