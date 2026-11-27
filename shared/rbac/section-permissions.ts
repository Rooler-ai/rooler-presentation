import { PERMISSIONS, type Permission } from "./permissions";

/**
 * Read permission(s) that open each `/company-settings/<slug>` section.
 * One list drives the sub-page guards, the settings shell nav, the sidebar
 * "Administration" group and the command palette — keep them in sync here.
 *
 * Key order = nav order (the shell groups these into the Figma 3495:47640
 * sections: Organization, HR settings, Safety, Accounting, Fleet, AI, General);
 * `resolveCompanySettingsPath` lands on the first entry the member may read.
 */
export const COMPANY_SETTINGS_SECTION_PERMISSIONS = {
  // Organization
  // Org overview + companies. The backend gates reads by mere membership, but
  // an ungated section would violate the BAC-351 "every section is gated"
  // invariant (and open the whole Administration area to everyone), so the
  // section rides the admin-config read permission; org/company writes are
  // additionally owner/admin-role-gated server-side and their buttons hide.
  organizations: [PERMISSIONS.COMPANY_CONFIG_READ],
  // Users = the Members tab (our org-wide directory, `member:read`; role
  // change `member:update`, company access `company_access:update`), the
  // Invitations tab + "Invite members" (`member:create`, BAC-453) and the
  // Roles tab (`role:read`) — any-of, so a reader of one reaches the section
  // and the tabs fall through to the one they may read.
  users: [PERMISSIONS.MEMBER_READ, PERMISSIONS.MEMBER_CREATE, PERMISSIONS.ROLE_READ],
  departments: [PERMISSIONS.DEPARTMENT_READ],
  // Sites (`/settings/sites`): each company's yards, home terminals, shops, OSHA
  // establishments and offices — any of the reads the backend lists accept it;
  // adding, editing and deleting need company_config:update.
  sites: [
    PERMISSIONS.COMPANY_CONFIG_READ,
    PERMISSIONS.TRUCK_READ,
    PERMISSIONS.TRAILER_READ,
    PERMISSIONS.DRIVER_READ,
    PERMISSIONS.CLAIM_READ,
  ],
  billing: [PERMISSIONS.BILLING_READ],
  // HR settings — hiring sources and boarding templates moved here from `/hr`
  // (2026-09-01): they configure the ATS rather than run it.
  // Hiring pipeline = the hiring-case settings (steps, rules, insurance; scores are under `scoring`;
  // docs/guides/hr/11). The old "Pipeline" page (configurable stages) is gone: the stages are fixed.
  "hiring-pipeline": [PERMISSIONS.HIRING_SETTINGS_READ],
  // Hiring rules + AI calls = the company-wide hiring settings (`…/settings/company`, the
  // screening agencies, the Quick apply's automatic-calls switch) — the same for every
  // position type, so they left the per-position Hiring pipeline page (2026-11-24).
  "hiring-rules": [PERMISSIONS.HIRING_SETTINGS_READ],
  "hiring-ai-calls": [PERMISSIONS.HIRING_SETTINGS_READ],
  // Hiring forms = the application / onboarding form configuration of the same settings domain.
  "hiring-forms": [PERMISSIONS.HIRING_SETTINGS_READ],
  "hiring-sources": [PERMISSIONS.PIPELINE_READ],
  "boarding-templates": [
    PERMISSIONS.ONBOARDING_TEMPLATE_READ,
    PERMISSIONS.OFFBOARDING_TEMPLATE_READ,
  ],
  leave: [PERMISSIONS.LEAVE_REQUEST_READ],
  "referral-settings": [PERMISSIONS.REFERRAL_SETTINGS_READ],
  // Safety
  // Scoring: `/scores/settings` — the hiring and safety scores per position type, the
  // operating score weights and the driver app switches (company_config:read; saving
  // needs company_config:update).
  scoring: [PERMISSIONS.COMPANY_CONFIG_READ],
  "compliance-rules": [PERMISSIONS.COMPLIANCE_READ],
  // Claim settings: Stages (`GET /claims/workflow-templates`, handoff 08; editing needs
  // claim:update) and Fault decision (`GET /settings/safety/claims`, handoff safety 11;
  // saving needs claim:settings).
  "claim-stages": [PERMISSIONS.CLAIM_READ],
  "safety-events": [PERMISSIONS.SAFETY_EVENT_READ],
  discipline: [PERMISSIONS.SAFETY_EVENT_READ],
  "report-returns": [PERMISSIONS.INSPECTION_READ],
  // Inspection pay rules, pay decision settings, driver's share settings (handoff safety 12,
  // wave 2) — read with pay_decision:read, save with pay_rule:manage.
  "inspection-pay-rules": [PERMISSIONS.PAY_DECISION_READ],
  "pay-decisions": [PERMISSIONS.PAY_DECISION_READ],
  "driver-share": [PERMISSIONS.PAY_DECISION_READ],
  // Ticket settings (`/settings/safety/citations`, handoff safety 14) — saving needs
  // citation:settings.
  tickets: [PERMISSIONS.CITATION_READ],
  // Safety training (`/settings/safety/training-lessons` + `/training-rules`, handoff safety 15):
  // read with training:manage or safety_event:read (any-of), editing needs training:manage.
  training: [PERMISSIONS.TRAINING_MANAGE, PERMISSIONS.SAFETY_EVENT_READ],
  // Accounting
  accounting: [PERMISSIONS.INVOICE_SETTINGS_READ, PERMISSIONS.COMPANY_CONFIG_READ],
  factoring: [PERMISSIONS.FACTORING_INTEGRATION_READ, PERMISSIONS.COMPANY_FACTOR_READ],
  "financial-types": [PERMISSIONS.FINANCIAL_TYPE_READ],
  payroll: [PERMISSIONS.PAYROLL_SETTINGS_READ],
  "tariffs-policies": [PERMISSIONS.CHARGE_TARIFF_READ],
  // Drivers tab / Employees tab — either one opens the page.
  "recurring-charges": [PERMISSIONS.CHARGE_TARIFF_READ, PERMISSIONS.EMPLOYEE_PAY_READ],
  // Fleet
  "asset-types": [PERMISSIONS.ASSET_READ, PERMISSIONS.INVENTORY_ASSET_READ],
  procedures: [PERMISSIONS.PROCEDURE_READ],
  routing: [PERMISSIONS.COMPANY_CONFIG_READ],
  // Yard checklists (`/settings/fleet/yards`, handoff 16) — saving needs yard_visit:manage.
  yards: [PERMISSIONS.YARD_VISIT_READ],
  // AI
  // External assistants: the ChatGPT / Claude connector's switch, limits and audit
  // log (organization-level; the backend answers 403 without ai:external_manage).
  "external-assistants": [PERMISSIONS.AI_EXTERNAL_MANAGE],
  // General
  templates: [PERMISSIONS.COMPANY_TEMPLATE_READ],
  tags: [PERMISSIONS.TAGS_READ],
  integrations: [PERMISSIONS.INTEGRATION_READ],
  // Mail security: the organization's scan mode, policy and lists
  // (organization-level; saving needs mail_security:manage).
  "mail-security": [PERMISSIONS.MAIL_SECURITY_READ],
  // Announcements: the organization's own in-app announcements (organization-level;
  // writing needs announcement:manage).
  announcements: [PERMISSIONS.ANNOUNCEMENT_READ],
  telephony: [PERMISSIONS.VOICE_READ],
  telegram: [PERMISSIONS.INTEGRATION_READ],
  "folder-management": [PERMISSIONS.FILE_READ],
  "system-jobs": [PERMISSIONS.SYSTEM_JOB_READ],
} as const satisfies Record<string, readonly Permission[]>;

export type CompanySettingsSectionSlug = keyof typeof COMPANY_SETTINGS_SECTION_PERMISSIONS;

/**
 * First `/company-settings/<slug>` the member may open, in nav order, as an
 * app-relative path the caller scopes (`useScopedHref` / `scopedHref`).
 * `null` = nothing at all (the area guard bounces such a member anyway).
 */
export const resolveCompanySettingsPath = (
  granted: readonly string[] | undefined,
): string | null => {
  const entries = Object.entries(COMPANY_SETTINGS_SECTION_PERMISSIONS) as [
    CompanySettingsSectionSlug,
    readonly Permission[],
  ][];
  const allowed = (perms: readonly Permission[]) =>
    !granted || perms.some((p) => granted.includes(p));
  const hit =
    entries.find(([, perms]) => perms.length > 0 && allowed(perms)) ??
    entries.find(([, perms]) => perms.length === 0);
  return hit ? `/company-settings/${hit[0]}` : null;
};

/** Any-of for entering the administration area at all. */
export const COMPANY_SETTINGS_ANY_OF: readonly Permission[] = [
  ...new Set(Object.values(COMPANY_SETTINGS_SECTION_PERMISSIONS).flat()),
];
