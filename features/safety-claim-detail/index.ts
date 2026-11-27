/**
 * Safety · Claim detail (docs/guides/safety/handoff/07-claim-detail.md): the
 * stage bar, the current stage's tasks and inline forms, the activity log and
 * AI summary, and the sidebar (financials, insurance, cargo rules, letters,
 * stakeholders, next action, details, driver injury). The claims list lives in
 * `features/claims`; this slice never imports it.
 */
export { ClaimDetailScreen, type ClaimDetailScreenProps } from "./ui/claim-detail-screen";
export { ClaimDocumentsTab, type ClaimDocumentsTabProps } from "./ui/documents/claim-documents-tab";
