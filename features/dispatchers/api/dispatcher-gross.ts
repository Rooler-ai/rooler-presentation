/**
 * The dispatcher page's figures — the isolation point for the two BAC-429
 * reads. `GET /dispatchers/{uuid}/summary` answers the whole KPI strip for a
 * date range over the selected companies (`X-Company-IDs`), on the same basis
 * as `GET /gross-boards/stats` filtered to the dispatcher, so the strip and
 * the board under it agree. `GET /dispatchers/{uuid}/daily-gross` is the
 * Gross & Net chart: one row per calendar day (zeros where nothing ran), a
 * load counted on its pickup date as the analytics trend does — so its sum
 * can differ from the strip at a month's edges (the board's week rule). The
 * board itself is the `widgets/dispatcher-gross` widget's own request.
 */
import {
  dispatchersDispatcherDailyGrossRoute,
  dispatchersDispatcherSummaryRoute,
} from "@/shared/api/generated/dispatchers/dispatchers";
import type { DispatcherDailyRow, DispatcherSummaryRead } from "@/shared/api/generated/models";

export interface DispatcherGrossRange {
  dispatcherUuid: string;
  /** `YYYY-MM-DD`, inclusive. */
  start: string;
  end: string;
}

async function getSummary({
  dispatcherUuid,
  start,
  end,
}: DispatcherGrossRange): Promise<DispatcherSummaryRead> {
  return dispatchersDispatcherSummaryRoute(dispatcherUuid, { start_date: start, end_date: end });
}

async function getDailyGross({
  dispatcherUuid,
  start,
  end,
}: DispatcherGrossRange): Promise<DispatcherDailyRow[]> {
  return dispatchersDispatcherDailyGrossRoute(dispatcherUuid, { start_date: start, end_date: end });
}

export const dispatcherGrossApi = { getSummary, getDailyGross };
