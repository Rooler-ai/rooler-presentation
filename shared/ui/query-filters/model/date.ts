import { format } from "date-fns";

import { fieldWidget } from "./kind";
import { RANGE_FROM_OPERATOR, RANGE_TO_OPERATOR } from "./operators";
import type { FieldConfig, FilterRule } from "./types";

export { toIsoDate } from "@/shared/lib/format";

/**
 * ISO `yyyy-mm-dd` → Date (local date, no timezone shift).
 *
 * Deliberately NOT the shared `parseIsoDate`: the unanchored regex also accepts
 * a `yyyy-mm-dd…` datetime and keeps its local calendar day (pinned by
 * `date.test.ts`), where the shared version would parse the full instant.
 */
export function parseIsoDate(value: string): Date | undefined {
  if (!value) return undefined;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** How the rules on one date field split into the editor's two modes. */
export interface DateSelection {
  /** Both bounds present — the "Between" tab owns this filter. */
  isRange: boolean;
  from?: FilterRule;
  to?: FilterRule;
  /** The lone comparison the "On / before / after" tab owns. */
  single?: FilterRule;
}

/**
 * Split a date field's rules into a range or a single comparison.
 *
 * A range is BOTH bounds on the same field. One `$lte` on its own is the
 * "before" comparison, not half a range: reading it as one opens an empty
 * Between calendar and the next click silently rewrites `$lte D` into
 * `$gte D` + `$lte D`, changing what the filter means.
 */
export function dateSelection(rules: FilterRule[]): DateSelection {
  const from = rules.find((r) => r.op === RANGE_FROM_OPERATOR);
  const to = rules.find((r) => r.op === RANGE_TO_OPERATOR);
  const isRange = rules.length > 1 && Boolean(from) && Boolean(to);
  return isRange ? { isRange, from, to } : { isRange, single: rules[0] };
}

/**
 * A picked date range as one short line ("Aug 1 – Sep 1"), or `undefined` when
 * the field is not a date or is not filtered by a range. The year is only
 * spelled out when the window leaves the current one, so the common case stays
 * short enough for a toolbar button.
 */
export function dateRangeSummary(
  fieldConfig: FieldConfig | undefined,
  rules: FilterRule[],
): string | undefined {
  const widget = fieldWidget(fieldConfig);
  if (widget !== "date" && widget !== "datetime") return undefined;

  const { isRange, from, to } = dateSelection(rules);
  if (!isRange) return undefined;

  const start = parseIsoDate(String(from?.value ?? ""));
  const end = parseIsoDate(String(to?.value ?? ""));
  if (!start || !end) return undefined;

  const thisYear = new Date().getFullYear();
  const pattern =
    start.getFullYear() === thisYear && end.getFullYear() === thisYear ? "MMM d" : "MMM d, yyyy";
  return `${format(start, pattern)} – ${format(end, pattern)}`;
}
