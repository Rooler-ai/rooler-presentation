import { formatDate } from "@/shared/lib/format";

/** Leave dates are calendar days: `formatDate` keeps them on that day in any time zone. */
export function formatLeaveDate(iso: string | null | undefined): string {
  return formatDate(iso);
}

/** Today on this device as yyyy-MM-dd. */
export function localTodayIso(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
