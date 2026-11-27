/**
 * The Safety › Inspections page (design-inspections.md, handoff 01): the
 * overview (the summary cards), the `?tab=` strip's tabs and counts,
 * the "Needs attention" panel and the Inspections table. The route composes
 * them; exported through `@/features/inspection`.
 */
export { InspectionsOverview } from "./ui/inspections-overview";
export { InspectionsHeaderActions } from "./ui/header-actions";
export { InspectionsAttentionPanel } from "./ui/attention-panel";
export { InspectionsBoardTable } from "./ui/table/inspections-board-table";
export { useInspectionsBoardTabs, type InspectionsBoardTabItem } from "./hooks/use-board-tabs";
export { INSPECTIONS_TAB_PARAM, type InspectionsBoardTab } from "./lib/board-tabs";
export { readAlreadyOnFile, type AlreadyOnFile } from "./lib/upload-conflict";
