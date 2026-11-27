/**
 * FE-side grouping of catalog resources into product domains for the role
 * editor accordion — the API exposes only `resource`, no domain.
 *
 * Aligned with the app's navigation areas. Resources missing here fall into
 * "Other" (never hidden), so a new backend resource degrades gracefully —
 * add it to the map when it ships.
 */
export const PERMISSION_DOMAIN_ORDER = [
  "Dispatch",
  "Fleet",
  "Safety",
  "Accounting",
  "HR & Recruiting",
  "AI & Voice",
  "Company & Admin",
  "Other",
] as const;

export type PermissionDomain = (typeof PERMISSION_DOMAIN_ORDER)[number];

const MAP: Record<string, PermissionDomain> = {
  // Dispatch
  load: "Dispatch",
  trip: "Dispatch",
  broker: "Dispatch",
  dispatcher: "Dispatch",
  place: "Dispatch",

  // Fleet
  truck: "Fleet",
  trailer: "Fleet",
  driver: "Fleet",
  maintenance: "Fleet",
  issue: "Fleet",
  pti: "Fleet",
  inspection: "Fleet",
  work_order: "Fleet",
  vendor: "Fleet",
  fuel_card: "Fleet",
  fuel_transaction: "Fleet",
  toll: "Fleet",

  // Safety
  claim: "Safety",
  compliance: "Safety",
  general_issue: "Safety",

  // Accounting
  ap_payroll: "Accounting",
  ar_batch: "Accounting",
  bills: "Accounting",
  ledger: "Accounting",
  submissions: "Accounting",
  charge_tariff: "Accounting",
  payroll_settings: "Accounting",
  invoice_settings: "Accounting",
  driver_contracts: "Accounting",
  employee_contracts: "Accounting",
  employee_pay: "Accounting",
  company_factor: "Accounting",
  factoring_integration: "Accounting",

  // HR & Recruiting
  employee: "HR & Recruiting",
  candidate: "HR & Recruiting",
  interview: "HR & Recruiting",
  pipeline: "HR & Recruiting",
  reminder: "HR & Recruiting",
  onboarding: "HR & Recruiting",
  onboarding_template: "HR & Recruiting",
  offboarding: "HR & Recruiting",
  offboarding_template: "HR & Recruiting",
  referral_reward: "HR & Recruiting",
  referral_settings: "HR & Recruiting",
  leave_request: "HR & Recruiting",
  leave_settings: "HR & Recruiting",
  feedback: "HR & Recruiting",

  // AI & Voice
  ai: "AI & Voice",
  voice: "AI & Voice",
  system_call_type: "AI & Voice",
  // The agent's Telegram tools (`telegram:read` / `telegram:send`, doc 12 §2.19).
  telegram: "AI & Voice",

  // Company & Admin
  role: "Company & Admin",
  // Organization members (`member:*`) and their company access
  // (`company_access:update`) — doc 12 §2.5; `invite:*` left the catalog.
  member: "Company & Admin",
  company_access: "Company & Admin",
  personal_integration: "Company & Admin",
  integration: "Company & Admin",
  company_config: "Company & Admin",
  company_template: "Company & Admin",
  billing: "Company & Admin",
  tags: "Company & Admin",
  file: "Company & Admin",
  event_log: "Company & Admin",
  data_export: "Company & Admin",
};

export const domainOfResource = (resource: string): PermissionDomain => MAP[resource] ?? "Other";

/** The resources the map files under a domain — every one must be a catalog domain (tested). */
export const MAPPED_PERMISSION_RESOURCES: readonly string[] = Object.keys(MAP);
