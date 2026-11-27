/**
 * Administration › Safety › Inspection pay rules (handoff safety 12 §1): the
 * company's clean bonus, violation charge, late-report charge and team-truck
 * rules, kept as versions (`GET/POST /settings/safety/inspection-pay-rules`,
 * `GET …/versions`, `POST /safety/inspection-pay-rules/preview`).
 */
export { InspectionPayRulesPage } from "./ui/inspection-pay-rules-page";
export { useInspectionPayRules } from "./hooks/use-inspection-pay-rules";
