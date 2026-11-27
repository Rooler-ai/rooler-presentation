import { formatMoney } from "@/shared/lib/format";
import type { LoadSummaryRead } from "@/shared/api/generated/models";

/**
 * The strip's own number format, not the app-wide `formatMoney` / `formatMiles`:
 * these are whole-fleet totals in the millions, where the cents are noise and a
 * comma every three digits is a wall. Groups read wider apart, and the fraction
 * is dropped.
 *
 * The separator is a non-breaking space so a figure never wraps mid-number.
 */
const groupedFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const groupWithSpaces = (value: string | number): string =>
  groupedFormatter.format(Number(value)).replace(/,/g, "\u00a0");

/** Decimal-string total → `$114 207 466`; unparseable input is passed through. */
export const formatSummaryMoney = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  return Number.isFinite(Number(value)) ? `$${groupWithSpaces(value)}` : value;
};

/**
 * How many loads the totals cover → `217`. Worth its own cell: it is the only
 * figure that separates "the filter matched nothing" from "these loads really
 * do add up to zero".
 */
export const formatSummaryCount = (value: number | null | undefined): string =>
  value === null || value === undefined ? "—" : groupWithSpaces(value);

/** Decimal-string mileage → `53 396 093 mi`. */
export const formatSummaryMiles = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  return Number.isFinite(Number(value)) ? `${groupWithSpaces(value)} mi` : value;
};

/**
 * Rate per mile as the summary endpoint sends it — a decimal STRING, or null
 * when the filtered loads ran no miles. Null reads as a dash: `$0.00` would say
 * "we earn nothing per mile" when the truth is "there are no miles to divide
 * by".
 *
 * The cents stay here while the totals above drop theirs: a rate per mile lives
 * entirely in them — `$2.27` rounded to `$2` is not the same number.
 *
 * Not `model/formatters.ts`'s `formatRpm`, which takes a number off a load row
 * and renders an empty string for null — right for a table cell, wrong for a
 * figure that has to state its own absence.
 */
export const formatSummaryRpm = (value: string | null | undefined): string =>
  value === null || value === undefined || value === "" ? "—" : formatMoney(value);

export interface LoadSummaryCell {
  label: string;
  value: string;
}

/**
 * The strip's cells, in the order the design lays them out (Figma 2760:41835).
 *
 * `driver_gross` is here and `driver_pay` deliberately is not: the first is the
 * gross a driver's pay is computed from, the second is what payroll has already
 * paid out, and they are not comparable until a pay period closes. Side by side
 * they would invite reading the gap as a shortfall.
 */
export function toLoadSummaryCells(summary: LoadSummaryRead): LoadSummaryCell[] {
  return [
    { label: "Loads", value: formatSummaryCount(summary.load_count) },
    { label: "Total pay", value: formatSummaryMoney(summary.total_pay) },
    { label: "Total load pay", value: formatSummaryMoney(summary.total_load_pay) },
    { label: "Driver gross", value: formatSummaryMoney(summary.driver_gross) },
    { label: "Total miles", value: formatSummaryMiles(summary.total_miles) },
    { label: "Empty miles", value: formatSummaryMiles(summary.empty_miles) },
    { label: "RPM for loaded miles", value: formatSummaryRpm(summary.rpm_loaded) },
    { label: "RPM for total miles", value: formatSummaryRpm(summary.rpm_total) },
    { label: "Service fee", value: formatSummaryMoney(summary.service_fee) },
  ];
}

/** Cell labels alone, for the frame drawn before the first response lands. */
export const LOAD_SUMMARY_LABELS = toLoadSummaryCells({
  load_count: 0,
  total_pay: "",
  total_load_pay: "",
  accessorial_pay: "",
  driver_gross: "",
  driver_pay: "",
  total_miles: "",
  loaded_miles: "",
  empty_miles: "",
  rpm_loaded: null,
  rpm_total: null,
  service_fee: "",
} as LoadSummaryRead).map((cell) => cell.label);
