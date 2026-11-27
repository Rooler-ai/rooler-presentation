import {
  forgetPreference,
  readJsonPreference,
  writeJsonPreference,
} from "@/shared/lib/json-preference";

/**
 * LocalStorage persistence for the gross-board dispatcher filter.
 * SSR-safe: both helpers no-op (returning the empty filter) when `window`
 * is unavailable, and swallow storage/JSON errors with a console warning (its
 * tests pin the warning).
 */

/**
 * The v1 key held dispatcher-RECORD uuids. The org restructure (ADR 0007,
 * migration 0002) dropped that table: a dispatcher is now the member's USER
 * uuid, so every saved v1 filter points at ids the API no longer knows and
 * would open the board empty. v2 starts clean; the v1 blob is deleted on the
 * first read so it stops lingering on disk.
 */
const GROSS_BOARD_DISPATCHER_FILTER_KEY_V1 = "gross-board-dispatcher-filter";

/**
 * LocalStorage key for persisting dispatcher filter (user uuids, org-wide —
 * valid across `?company=` changes, so not namespaced by the selection).
 */
export const GROSS_BOARD_DISPATCHER_FILTER_KEY = "gross-board-dispatcher-filter:v2";

/**
 * Load persisted dispatcher filter from localStorage
 */
export const loadPersistedDispatcherFilter = (): string[] => {
  forgetPreference(GROSS_BOARD_DISPATCHER_FILTER_KEY_V1);
  const parsed = readJsonPreference(GROSS_BOARD_DISPATCHER_FILTER_KEY, (error) =>
    console.warn("Failed to load gross board dispatcher filter from localStorage:", error),
  );
  return Array.isArray(parsed) ? parsed : [];
};

/**
 * Save dispatcher filter to localStorage
 */
export const saveDispatcherFilter = (uuids: string[]) => {
  writeJsonPreference(GROSS_BOARD_DISPATCHER_FILTER_KEY, uuids, (error) =>
    console.warn("Failed to save gross board dispatcher filter to localStorage:", error),
  );
};

/**
 * The team half of the same filter (BAC-384: a load is worked by a dispatcher
 * XOR a team, and the board endpoint ORs the two params). Same SSR/JSON safety
 * as the dispatcher helpers above, its own key so either half clears alone.
 * Team uuids survived the restructure unchanged, so no version bump here.
 */
const GROSS_BOARD_TEAM_FILTER_KEY = "gross-board-team-filter";

export const loadPersistedTeamFilter = (): string[] => {
  const parsed = readJsonPreference(GROSS_BOARD_TEAM_FILTER_KEY, (error) =>
    console.warn("Failed to load gross board team filter from localStorage:", error),
  );
  return Array.isArray(parsed) ? parsed : [];
};

export const saveTeamFilter = (uuids: string[]) => {
  writeJsonPreference(GROSS_BOARD_TEAM_FILTER_KEY, uuids, (error) =>
    console.warn("Failed to save gross board team filter to localStorage:", error),
  );
};
