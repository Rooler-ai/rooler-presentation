import type {
  FmcsaSyncStatusResponse,
  ForecastItem,
  InspectionsSummary,
  PointsForecast,
} from "@/shared/api/generated/models";

import { formatBoardDay, formatBoardLongDay } from "./dates";

/** Whole percent of `part / whole`; a zero denominator reads 0% (design §3). */
export const percentText = (part: number, whole: number): string =>
  whole > 0 ? `${Math.round((part / whole) * 100)}%` : "0%";

/** A summary card's content. */
export interface SummaryCardText {
  label: string;
  value: string;
  sub: string;
  tone: "neutral" | "warning";
}

/** The five summary cards (design §3, handoff 01 `GET /inspections/summary`). */
export const summaryCards = (summary: InspectionsSummary): SummaryCardText[] => {
  const byBasic = summary.points_by_basic ?? {};
  return [
    {
      label: "Inspections",
      value: String(summary.total),
      sub: `${summary.on_fmcsa} on FMCSA · ${summary.waiting_on_fmcsa} waiting on FMCSA`,
      tone: "neutral",
    },
    {
      label: "Clean",
      value:
        summary.clean_rate === null || summary.clean_rate === undefined
          ? "—"
          : `${summary.clean_rate}%`,
      sub: `${summary.clean} of ${summary.total} with no violations`,
      tone: "neutral",
    },
    {
      label: "Vehicle out of service",
      value: percentText(summary.vehicle_oos, summary.vehicle_inspections),
      sub: `${summary.vehicle_oos} of ${summary.vehicle_inspections} vehicle inspections`,
      tone: summary.vehicle_oos > 0 ? "warning" : "neutral",
    },
    {
      label: "Driver out of service",
      value: percentText(summary.driver_oos, summary.driver_inspections),
      sub: `${summary.driver_oos} of ${summary.driver_inspections} driver inspections`,
      tone: summary.driver_oos > 0 ? "warning" : "neutral",
    },
    {
      label: "SMS points today",
      value: String(summary.points_today),
      sub: `Vehicle Maintenance ${byBasic.VM ?? 0} · Unsafe Driving ${byBasic.UD ?? 0} · HOS ${byBasic.HOS ?? 0}`,
      tone: summary.points_today > 0 ? "warning" : "neutral",
    },
  ];
};

/** A "Points coming off" row: "395.3(a)(2) · Omar Haddad · HOS Compliance" (G14). */
export const forecastItemWhat = (item: ForecastItem): string => {
  const who =
    item.driver?.full_name?.trim() ||
    (item.truck?.truck_number ? `truck ${item.truck.truck_number}` : null) ||
    (item.trailer?.trailer_number ? `trailer ${item.trailer.trailer_number}` : null);
  return [item.code, who, item.basic_name].filter(Boolean).join(" · ");
};

/** The green delta, with a true minus sign: "−7". */
export const forecastDeltaText = (delta: number): string =>
  delta < 0 ? `−${Math.abs(delta)}` : `+${delta}`;

/** "Down 18 points by Dec 19 if nothing new is added: 264 → 246." */
export const forecastSummaryText = (forecast: PointsForecast, now: Date = new Date()): string => {
  const down = forecast.total_now - forecast.total_after;
  if (down <= 0) return `No points come off in the next ${forecast.days} days.`;
  const by = formatBoardDay(forecast.until, now);
  return `Down ${down} points${by ? ` by ${by}` : ""} if nothing new is added: ${forecast.total_now} → ${forecast.total_after}.`;
};

/** Forecast rows, soonest first (the server sorts; kept stable here). */
export const sortForecastItems = (items: readonly ForecastItem[] | undefined): ForecastItem[] =>
  [...(items ?? [])].sort((a, b) => a.date.localeCompare(b.date));

/**
 * The day FMCSA data runs through: the latest finished sync job. Null when no
 * job has finished.
 */
export const fmcsaDataThrough = (status: FmcsaSyncStatusResponse | undefined): string | null => {
  let latest: string | null = null;
  for (const job of status?.jobs ?? []) {
    const at = job.completed_at ?? job.finished_at;
    if (at && (!latest || at > latest)) latest = at;
  }
  return latest;
};

/** The intro's description line (G13: no carrier name / USDOT source, so they are left out). */
export const boardDescription = (dataThrough: string | null): string =>
  dataThrough
    ? `FMCSA data through ${formatBoardLongDay(dataThrough)}, checked every night · last 24 months`
    : "Every roadside inspection from FMCSA and your reports · last 24 months";
