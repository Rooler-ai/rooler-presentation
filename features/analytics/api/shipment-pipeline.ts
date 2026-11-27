/**
 * Upcoming shipment pipeline — the ONE analytics endpoint that looks FORWARD:
 * pickups/dropoffs already scheduled ahead of today. Its window is therefore
 * NOT derived from the dashboard period; it always runs from today over the
 * next {@link SHIPMENT_PIPELINE_DAYS} days.
 *
 * Null discipline (BAC-331): a scheduled-stop count is a tally, not
 * telemetry — a day the backend omits genuinely has nothing scheduled, so
 * counts and dollar values default to 0 and the axis is filled for every day
 * of the window (the revenue-series convention). Dollar values arrive as
 * decimal JSON strings and are parsed here.
 */

import { addDays, eachDayOfInterval } from "date-fns";

import { analyticsShipmentPipelineUpcomingEndpoint } from "@/shared/api/generated/analytics/analytics";
import { parseIsoDate, toIsoDate } from "@/shared/lib/format";

/** Decimal wire string → number, folding missing/non-numeric to 0. */
const num = (value: string | null | undefined): number => {
  const parsed = Number(value);
  return value != null && value !== "" && Number.isFinite(parsed) ? parsed : 0;
};

export const SHIPMENT_PIPELINE_DAYS = 14;

export interface ShipmentPipelineWindow {
  /** ISO `yyyy-mm-dd`, today. */
  rangeStart: string;
  /** ISO `yyyy-mm-dd`, last day of the forward window (inclusive). */
  rangeEnd: string;
}

/** Today → today + 13: a 14-day inclusive forward window, timezone-safe. */
export function getShipmentPipelineWindow(reference: Date = new Date()): ShipmentPipelineWindow {
  return {
    rangeStart: toIsoDate(reference),
    rangeEnd: toIsoDate(addDays(reference, SHIPMENT_PIPELINE_DAYS - 1)),
  };
}

export interface ShipmentPipelinePoint {
  /** ISO `yyyy-mm-dd`. */
  date: string;
  /** Pickups scheduled on the day. */
  pickups: number;
  /** Dropoffs scheduled on the day. */
  deliveries: number;
  /** Gross of the loads picking up that day, dollars. */
  pickupValue: number;
  /** Gross of the loads delivering that day, dollars. */
  deliveryValue: number;
}

/** One point per day of the window — quiet days present with zeros. */
export async function getShipmentPipeline(
  window: ShipmentPipelineWindow,
): Promise<ShipmentPipelinePoint[]> {
  const rows = await analyticsShipmentPipelineUpcomingEndpoint({
    start_date: window.rangeStart,
    end_date: window.rangeEnd,
  });

  const byDay = new Map<string, ShipmentPipelinePoint>();
  for (const row of rows) {
    const date = row.period.slice(0, 10);
    byDay.set(date, {
      date,
      pickups: row.pickups,
      deliveries: row.deliveries,
      pickupValue: num(row.pickup_value),
      deliveryValue: num(row.delivery_value),
    });
  }

  const start = parseIsoDate(window.rangeStart);
  const end = parseIsoDate(window.rangeEnd);
  if (!start || !end) return [...byDay.values()];

  return eachDayOfInterval({ start, end }).map(
    (day): ShipmentPipelinePoint =>
      byDay.get(toIsoDate(day)) ?? {
        date: toIsoDate(day),
        pickups: 0,
        deliveries: 0,
        pickupValue: 0,
        deliveryValue: 0,
      },
  );
}
