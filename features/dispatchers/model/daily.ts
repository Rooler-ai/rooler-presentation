import { format } from "date-fns";

import type { DispatcherDailyRow } from "@/shared/api/generated/models";

import { decimal } from "./summary";

/** One day of the Gross & Net chart; `tick` is the day of the month as the axis shows it. */
export interface DispatcherDailyPoint {
  day: string;
  tick: string;
  gross: number;
  net: number;
}

/**
 * `GET /dispatchers/{uuid}/daily-gross` → the chart's points (BAC-429 item 2).
 * The backend answers every calendar day of the range with zeros where nothing
 * ran, so the axis is continuous; days after `today` are dropped — a zero for
 * a day that hasn't happened would read as a crash (the analytics charts clip
 * the same way). An unreadable figure counts as zero: the line stays
 * continuous and the tooltip shows what the backend sent.
 */
export function toDailyPoints(
  rows: readonly DispatcherDailyRow[],
  today: Date = new Date(),
): DispatcherDailyPoint[] {
  const last = format(today, "yyyy-MM-dd");
  return rows
    .filter((row) => row.day <= last)
    .map((row) => ({
      day: row.day,
      tick: String(Number(row.day.slice(8, 10)) || row.day),
      gross: decimal(row.gross) ?? 0,
      net: decimal(row.net) ?? 0,
    }));
}
