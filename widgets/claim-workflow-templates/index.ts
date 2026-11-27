/**
 * Claim stage templates — a company's own stages and tasks per claim kind
 * (`PUT` / `DELETE /claims/workflow-templates/{kind}`), handoff 08 "Editing the
 * company's templates". Edited on Administration › Safety › Claim stages
 * (`/company-settings/claim-stages?kind=`).
 *
 * A widget, not a feature: the crash file's "Add a matter"
 * (`features/safety-incident-files`) and the Claims board (`features/claims`)
 * link to it, and a feature may import neither a sibling nor a widget — the app
 * routes pass the links in through the features' slot props.
 *
 * Import from `@/widgets/claim-workflow-templates` only; avoid deep imports.
 */
export { ClaimStagesSettingsPage } from "./ui/claim-stages-settings-page";
export {
  EditClaimTemplateButton,
  type EditClaimTemplateButtonProps,
} from "./ui/edit-template-button";
export { claimStagesHref } from "./model/claim-stages-route";
export { workflowTemplateKeys } from "./hooks/use-workflow-templates";
