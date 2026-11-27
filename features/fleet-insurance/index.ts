/**
 * Fleet insurance feature — public API (`docs/guides/fleet/05`–`07`):
 * coverages and their terms, unit notices to the insurer, usage reports,
 * policy documents and the schedule check, the FMCSA liability watch.
 * Import from `@/features/fleet-insurance` only.
 */
export { InsurancePoliciesPanel } from "./ui/insurance-policies-panel";
export { PolicyCreatePage } from "./ui/policies/policy-create-page";
export { PolicyDetailPage } from "./ui/policies/policy-detail-page";
export { InsuranceNoticesPanel } from "./ui/insurance-notices-panel";
export { InsuranceReportsPanel } from "./ui/insurance-reports-panel";
export { InsuranceDocumentsPanel } from "./ui/insurance-documents-panel";
export { InsuranceDocumentReview } from "./ui/insurance-document-review";
export { InsuranceLiabilityPanel } from "./ui/insurance-liability-panel";
export { LiabilityAlertBanner } from "./ui/liability/liability-alert-banner";
export { AddCoveragePage } from "./ui/add-coverage/add-coverage-page";
export { useFleetInsuranceRealtime } from "./realtime";
