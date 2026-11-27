import {
  endOfMonth,
  endOfWeek,
  endOfYear,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subMonths,
  subWeeks,
  subYears,
} from "date-fns";

/** A named window the range picker can fill in with one click. */
export interface DatePreset {
  label: string;
  /** Evaluated on click, so the window is always anchored to "now". */
  range: () => { from: Date; to: Date };
}

/**
 * The shortcuts beside the range calendar.
 *
 * Unlike the analytics dashboard's presets these are not clamped to today —
 * a filter looks forward as often as back (pickups scheduled next week), so
 * "This week" means the whole week, not the part of it that has happened.
 *
 * Weeks start Sunday, matching the calendar itself and the US operating week
 * these boards are read against.
 */
export const LAST_WEEK_PRESET: DatePreset = {
  label: "Last week",
  range: () => {
    const d = subWeeks(new Date(), 1);
    return { from: startOfWeek(d), to: endOfWeek(d) };
  },
};

export const DATE_PRESETS: DatePreset[] = [
  {
    label: "This week",
    range: () => ({ from: startOfWeek(new Date()), to: endOfWeek(new Date()) }),
  },
  LAST_WEEK_PRESET,
  {
    label: "Current month",
    range: () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) }),
  },
  {
    label: "Last month",
    range: () => {
      const d = subMonths(new Date(), 1);
      return { from: startOfMonth(d), to: endOfMonth(d) };
    },
  },
  {
    label: "This year",
    range: () => ({ from: startOfYear(new Date()), to: endOfYear(new Date()) }),
  },
  {
    label: "Last year",
    range: () => {
      const d = subYears(new Date(), 1);
      return { from: startOfYear(d), to: endOfYear(d) };
    },
  },
];
