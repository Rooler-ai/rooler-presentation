/**
 * Administration › Safety › Pay decisions (handoff safety 12 §2): the
 * company's pay-decision defaults (`GET/PUT /settings/safety/pay-decisions`).
 * Distinct from the `/safety/pay-decisions` queue page.
 */
export { PayDecisionSettingsPage } from "./ui/pay-decision-settings-page";
export { usePayDecisionSettings } from "./hooks/use-pay-decision-settings";
export { PAY_DECISION_FINANCIAL_TYPE_SLOTS } from "./model/financial-type-slots";
