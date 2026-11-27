import { toIsoDate } from "@/shared/lib/format";

/**
 * Rules over the `yyyy-mm-dd` strings the date fields hold (`""` = not set).
 * The format compares lexicographically, so no parsing is needed; an unset
 * side never fails a rule.
 */

export const todayIsoDate = (): string => toIsoDate(new Date());

/** A set date after today. */
export const isFutureIsoDate = (value: string): boolean => value !== "" && value > todayIsoDate();

/** Both set, and `value` falls before `than`. */
export const isBeforeIsoDate = (value: string, than: string): boolean =>
  value !== "" && than !== "" && value < than;
