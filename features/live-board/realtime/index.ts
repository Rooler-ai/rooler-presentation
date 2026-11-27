/**
 * Live-board WebSocket bridge.
 *
 * - `use-live-board-realtime` — hook (subscribe)
 * - `live-board-realtime-patchers` — pure reducers on `LiveBoardEntry`
 * - `live-board-realtime-cache` — row removal / board refetch on the TanStack cache
 */
export { useLiveBoardRealtime } from "./use-live-board-realtime";
