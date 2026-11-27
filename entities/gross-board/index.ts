/**
 * `gross-board` entity — cross-feature primitives.
 * Hosts the Zustand store with normalized gross-board events so that
 * `features/gross-board` and `features/calendar` (week view) share
 * the same source of truth. Import from `@/entities/gross-board` only.
 */
export * from "./model/stores/gross-board.store";
export { getGrossBoardSettings, putGrossBoardSettings } from "./api/gross-board-settings";
export { grossBoardGroupKey, grossBoardGroupLabel, isTeamGroup } from "./lib/group-identity";
export type { GrossBoardDispatch, GrossBoardEvent, GrossBoardSettingsValues } from "./model/types";
