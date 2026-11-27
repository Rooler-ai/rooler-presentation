import type { GrossBoardEvent } from "@/entities/gross-board";

/**
 * A driver's week totals as the gross board computes them (`total_revenue` /
 * `total_miles` — backend `gross_boards/queries/gross_board.py`): the rate and
 * miles of the week's LOAD and DRAFT items; EVENTs (Home, Vacation …) don't
 * count. Summed over the items the API returned for the week — the backend's
 * own week rule — never over the cards a view happens to render.
 */
export function weekTotals(events: readonly GrossBoardEvent[]): { revenue: number; miles: number } {
  let revenue = 0;
  let miles = 0;
  for (const event of events) {
    if (event.object_type !== "load" && event.object_type !== "draft") continue;
    revenue += event.rate ?? 0;
    miles += event.miles ?? 0;
  }
  // Two decimals, as the API rounds them (and float sums drift).
  return { revenue: Math.round(revenue * 100) / 100, miles: Math.round(miles * 100) / 100 };
}
