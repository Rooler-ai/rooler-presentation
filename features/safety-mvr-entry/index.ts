/**
 * Safety › Tickets: "Enter convictions from an MVR" (handoff safety 14 §4,
 * `POST /safety/citations/from-mvr`). `EnterMvrButton` on the Tickets page
 * opens `/safety/tickets/mvr` (`widgets/enter-mvr-page`), which composes the
 * form, the read helpers and the saved summary exported here; the button
 * hides itself without `citation:manage`.
 */
export { ENTER_MVR_HREF, EnterMvrButton } from "./ui/enter-mvr-button";
export { MvrEntryForm, type MvrSaved } from "./ui/mvr-entry-form";
export { MvrReadResult } from "./ui/mvr-read-result";
export { MvrResultSummary } from "./ui/mvr-result-summary";
export { mvrFilesOf, mvrReadToDefaults, readMvr } from "./model/read-mvr";
