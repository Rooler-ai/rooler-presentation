/**
 * Safety › Crashes (handoff 03, design-crashes.md): the board at
 * `/safety/crashes` and the crash page at `/safety/crashes/{uuid}` (which
 * also handles the DER page's `?acknowledge_page=` link — `CrashAcknowledgeView`
 * for a member without `inspection:read`). The crash file
 * (`…/file`) is `features/safety-incident-files`'s — linked by URL; the app
 * layer hands it the crash's Crash info, Location and Edit
 * (`CrashFileRailCards`, `CrashFileEditButton`) as slots.
 */
export { CrashesBoard, CrashesHeaderActions } from "./ui/crashes-board";
export { CrashDetailPage } from "./ui/detail/crash-detail-page";
export { CrashAcknowledgeView } from "./ui/detail/crash-acknowledge-view";
export { ACKNOWLEDGE_PAGE_PARAM, OPEN_CLAIM_CRASH_PARAM } from "./lib/search-params";
export { useCrashDetailQuery } from "./hooks/use-crash-queries";
export { formatCrashDay } from "./lib/crash-format";
export { CrashFileEditButton, CrashFileRailCards } from "./ui/detail/crash-file-parts";
