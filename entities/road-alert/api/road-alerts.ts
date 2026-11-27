import { fetchAllPages } from "@/shared/api/pagination";
import { trackingRoadWarningsListRoadWarnings } from "@/shared/api/generated/tracking-road-warnings/tracking-road-warnings";

import { roadAlertFromRest, type RoadAlertOwner, type RoadAlertRow } from "../model/road-alert";

/** The endpoint's own cap (larger values are clamped, not rejected). */
const PAGE_LIMIT = 200;

/**
 * A load's history is read whole: one hazard is up to three rows, and the tab
 * and the map need every one of them. Ten pages is 2,000 rows — far past any
 * real trip; it is the runaway guard, not an expected size.
 */
const LOAD_MAX_PAGES = 10;

/** A truck's history grows for as long as it drives; its card shows the newest page only. */
const TRUCK_MAX_PAGES = 1;

const OWNER_FILTER: Record<RoadAlertOwner["type"], string> = {
  load: "load.uuid",
  truck: "truck.uuid",
};

/**
 * `GET /tracking/road-warnings` for one load or truck, newest first. The drive
 * simulator's alerts stay out (`include_mock` is never sent). Needs
 * `tracking_position:read` — the hook gates on it, so this is not called
 * without.
 */
export const fetchRoadAlerts = async (owner: RoadAlertOwner): Promise<RoadAlertRow[]> => {
  const filters = JSON.stringify({ [OWNER_FILTER[owner.type]]: { $eq: owner.uuid } });
  const rows = await fetchAllPages(
    ({ page, limit }) =>
      trackingRoadWarningsListRoadWarnings({ filters, sort: "recorded_at:desc", page, limit }),
    { limit: PAGE_LIMIT, maxPages: owner.type === "load" ? LOAD_MAX_PAGES : TRUCK_MAX_PAGES },
  );
  return rows.map(roadAlertFromRest);
};
