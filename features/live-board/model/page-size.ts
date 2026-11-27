/**
 * How many board rows one request pulls, and the sizes the stats strip offers.
 * 250 by default so a whole fleet lands in the first request instead of paging
 * in; `GET /live-board` sets no upper bound on `limit`. The page state, the
 * table prop and the query hooks all default to this one number.
 */
export const LIVE_BOARD_LIMIT_OPTIONS = [50, 100, 150, 200, 250] as const;
export const LIVE_BOARD_DEFAULT_LIMIT: (typeof LIVE_BOARD_LIMIT_OPTIONS)[number] = 250;
