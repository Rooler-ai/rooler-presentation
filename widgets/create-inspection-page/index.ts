/**
 * Add-inspection page — the Auto / Manual create flow behind Safety >
 * Inspections > "Add inspection", and behind a vehicle tab's own Create.
 *
 * A widget, not a feature: it composes `features/inspection` with the shared
 * upload dropzone and entity pickers, and a feature may not import a sibling.
 */
export { CreateInspectionPage } from "./ui/create-inspection-page";
export { buildInspectionPrefillHref } from "./model/prefill";
