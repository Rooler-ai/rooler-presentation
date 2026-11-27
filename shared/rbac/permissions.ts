/**
 * RBAC — permission registry.
 *
 * Single source of truth for every permission string the **client** checks.
 * Mirrors the backend catalog 1:1 — `GET /api/v1/auth/rbac/permissions`
 * (303 entries as of 2026-10-14: BAC-351's 297, then the org restructure's
 * `*:assign` / `member:*` / `company_access:update`, doc 12 §2.19's
 * `telegram:*` and BAC-453's `member:create` / `member:delete`, minus the
 * retired `invite:*` and dispatcher writes; same names
 * the resolver writes to `permissions[]` in the auth/me response). Regenerate from the catalog
 * whenever the backend adds a domain: an entry that is NOT in the catalog is
 * a gate nobody can ever pass (this bit us with `invoice_settings:write` and
 * `role:write`).
 *
 * Conventions:
 *   - Add new permissions here only; do **not** invent ad-hoc strings in call sites.
 *   - String format: `<domain>:<action>`; constant = the string upper-snaked
 *     (`load:approve_status` → `LOAD_APPROVE_STATUS`).
 *   - Prefer `Permission` + `useCan` over role checks; `ROLES` / `KnownRole`
 *     exist only for copy that must branch by role name.
 *
 * Domain notes (docs/guides/rbac.md, docs/audit-rbac-2026-08-26.md):
 *   - `ap_payroll:update` also releases a settlement's record lock.
 *   - EDI: `edi_setup_request:create` covers the requester's own POST/PATCH/DELETE;
 *     `edi_setup_request:update` is the staff-side status ladder (docs/guides/edi.md).
 *   - `fuel_stop:*`: the catalog is per company and starts empty (2026-10-25) —
 *     the fuel planner finds no stops until the company imports its own.
 *     `fuel_stop:read` (list, detail, prices, networks, fuel route, export) is
 *     granted to every role; `fuel_stop:create` / `fuel_stop:update` (add,
 *     edit, import) to owner/admin/manager/dispatcher/updater.
 *   - `charge_tariff:*` (singular) is canonical; the plural set was retired
 *     with BAC-351.
 *   - `telegram:read` / `telegram:send` gate the AI agent's Telegram tools
 *     (doc 12 §2.19) — always the caller's OWN Telegram account; the backend
 *     refuses the tool itself, so no UI gate reads them yet.
 */

export const PERMISSIONS = {
  // accessorial_policy
  ACCESSORIAL_POLICY_READ: "accessorial_policy:read",
  ACCESSORIAL_POLICY_CREATE: "accessorial_policy:create",
  ACCESSORIAL_POLICY_UPDATE: "accessorial_policy:update",
  ACCESSORIAL_POLICY_DELETE: "accessorial_policy:delete",

  // ai — the deep agent rides ai:chat; ai:deep_chat never existed in the
  // backend seed (a stale dev-DB row kept it "working" on dev only).
  AI_CHAT: "ai:chat",
  AI_CODE_EXECUTION: "ai:code_execution",
  AI_KNOWLEDGE_READ: "ai:knowledge_read",
  AI_KNOWLEDGE_WRITE: "ai:knowledge_write",
  // The ChatGPT / Claude connector: its organization settings and audit log (owner, admin).
  AI_EXTERNAL_MANAGE: "ai:external_manage",

  // ai_agent — company-wide AI agents, triggers and custom bots (others' too).
  AI_AGENT_MANAGE: "ai_agent:manage",

  // analytics
  ANALYTICS_READ: "analytics:read",
  // Operating scores (docs/guides/tasks/handoff/scores-frontend-handoff.md): a driver's
  // behavioral score and reviews, a truck's health score.
  DRIVER_SCORE_READ: "driver_score:read",
  TRUCK_SCORE_READ: "truck_score:read",
  DRIVER_REVIEW_WRITE: "driver_review:write",
  // Narrower than `analytics:read` — recruiter-call recordings, transcripts and
  // their score rollups; seeded to admin only.
  ANALYTICS_RECRUITER_CALLS_READ: "analytics_recruiter_calls:read",

  // announcement — an organization's own in-app announcements (BAC-525, Administration ›
  // General › Announcements): read = the list, stats, acknowledgements, limits and the
  // audience size; manage = create, edit, publish, withdraw, archive, upload an image.
  // Seeded on owner + admin.
  ANNOUNCEMENT_READ: "announcement:read",
  ANNOUNCEMENT_MANAGE: "announcement:manage",

  // ap_payroll
  AP_PAYROLL_READ: "ap_payroll:read",
  AP_PAYROLL_CREATE: "ap_payroll:create",
  AP_PAYROLL_UPDATE: "ap_payroll:update",
  AP_PAYROLL_DELETE: "ap_payroll:delete",

  // ar_batch
  AR_BATCH_READ: "ar_batch:read",
  AR_BATCH_CREATE: "ar_batch:create",
  AR_BATCH_UPDATE: "ar_batch:update",
  AR_BATCH_DELETE: "ar_batch:delete",

  // asset
  ASSET_READ: "asset:read",

  // billing
  BILLING_READ: "billing:read",
  BILLING_UPDATE: "billing:update",

  // bills
  BILLS_READ: "bills:read",
  BILLS_CREATE: "bills:create",
  BILLS_UPDATE: "bills:update",
  BILLS_DELETE: "bills:delete",

  // broker
  BROKER_READ: "broker:read",
  BROKER_CREATE: "broker:create",
  BROKER_UPDATE: "broker:update",
  BROKER_DELETE: "broker:delete",

  // candidate
  CANDIDATE_READ: "candidate:read",
  CANDIDATE_CREATE: "candidate:create",
  CANDIDATE_UPDATE: "candidate:update",
  CANDIDATE_DELETE: "candidate:delete",
  CANDIDATE_HIRE: "candidate:hire",

  // carrier — FMCSA public carrier lookup (Analytics > Public Safety Record):
  // `read` covers every /safety/carriers read, `watch` the watchlist writes.
  CARRIER_READ: "carrier:read",
  CARRIER_WATCH: "carrier:watch",

  // charge_tariff
  CHARGE_TARIFF_READ: "charge_tariff:read",
  CHARGE_TARIFF_CREATE: "charge_tariff:create",
  CHARGE_TARIFF_UPDATE: "charge_tariff:update",
  CHARGE_TARIFF_DELETE: "charge_tariff:delete",
  CHARGE_TARIFF_ENROLL: "charge_tariff:enroll",

  // claim
  CLAIM_READ: "claim:read",
  CLAIM_CREATE: "claim:create",
  CLAIM_UPDATE: "claim:update",
  CLAIM_DELETE: "claim:delete",
  // Medical details of a driver injury (…/injury, medical rows); the claim or
  // incident file owner sees them without it (docs/guides/safety/handoff/00).
  CLAIM_MEDICAL_READ: "claim:medical_read",
  // Send a claim letter (acknowledgment, decision, status, first report of injury) — POST …/letters/{uuid}/send.
  CLAIM_LETTER_SEND: "claim_letter:send",
  // Safety › Crashes (BAC-565, handoff 43): the list, the page, the register; Report and Edit.
  CRASH_READ: "crash:read",
  CRASH_UPDATE: "crash:update",
  // Settings › Safety › Claims — days to decide fault, the shared-fault default (handoff safety 11).
  CLAIM_SETTINGS: "claim:settings",
  // Record or change the company's fault decision on an incident file (handoff safety 11).
  FAULT_DECIDE: "fault:decide",

  // company_config
  COMPANY_CONFIG_READ: "company_config:read",
  COMPANY_CONFIG_CREATE: "company_config:create",
  COMPANY_CONFIG_UPDATE: "company_config:update",
  COMPANY_CONFIG_DELETE: "company_config:delete",

  // company_access — a member's company list (`PUT /core/members/{uuid}/companies`),
  // seeded admin-only. Company access is the org-restructure replacement for
  // `DELETE /core/users/{uuid}`, which the FE never calls.
  COMPANY_ACCESS_UPDATE: "company_access:update",

  // company_factor
  COMPANY_FACTOR_READ: "company_factor:read",
  COMPANY_FACTOR_CREATE: "company_factor:create",
  COMPANY_FACTOR_UPDATE: "company_factor:update",
  COMPANY_FACTOR_DELETE: "company_factor:delete",

  // company_template
  COMPANY_TEMPLATE_READ: "company_template:read",
  COMPANY_TEMPLATE_CREATE: "company_template:create",
  COMPANY_TEMPLATE_UPDATE: "company_template:update",
  COMPANY_TEMPLATE_DELETE: "company_template:delete",

  // compliance
  COMPLIANCE_READ: "compliance:read",
  COMPLIANCE_CREATE: "compliance:create",
  COMPLIANCE_UPDATE: "compliance:update",
  COMPLIANCE_DELETE: "compliance:delete",

  // contact
  CONTACT_READ: "contact:read",
  CONTACT_CREATE: "contact:create",
  CONTACT_UPDATE: "contact:update",
  CONTACT_DELETE: "contact:delete",

  // data_export
  DATA_EXPORT_READ: "data_export:read",
  DATA_EXPORT_CREATE: "data_export:create",

  // dataqs — Safety · Disputes (DataQs requests, court cases)
  DATAQS_READ: "dataqs:read",
  DATAQS_WRITE: "dataqs:write",

  // department
  DEPARTMENT_READ: "department:read",
  DEPARTMENT_CREATE: "department:create",
  DEPARTMENT_UPDATE: "department:update",
  DEPARTMENT_DELETE: "department:delete",

  // dispatcher — a member listing (members whose role holds `trip:dispatch`);
  // no dispatcher record to create or delete, but `PATCH /dispatchers/{uuid}`
  // sets the member's 1–5 rating and second phone (BAC-429).
  DISPATCHER_READ: "dispatcher:read",
  DISPATCHER_UPDATE: "dispatcher:update",

  // driver
  DRIVER_READ: "driver:read",
  DRIVER_CREATE: "driver:create",
  DRIVER_UPDATE: "driver:update",
  DRIVER_DELETE: "driver:delete",
  DRIVER_REHIRE: "driver:rehire",
  // Move a driver between the organization's companies / the pool (org restructure).
  DRIVER_ASSIGN: "driver:assign",

  // driver_contracts
  DRIVER_CONTRACTS_READ: "driver_contracts:read",
  DRIVER_CONTRACTS_CREATE: "driver_contracts:create",
  DRIVER_CONTRACTS_UPDATE: "driver_contracts:update",
  DRIVER_CONTRACTS_DELETE: "driver_contracts:delete",

  // employee — the office staff list (HR → Employees): everyone who is not a driver.
  EMPLOYEE_READ: "employee:read",
  EMPLOYEE_UPDATE: "employee:update",

  // employee_contracts — how an office employee is paid in one company.
  EMPLOYEE_CONTRACTS_READ: "employee_contracts:read",
  EMPLOYEE_CONTRACTS_CREATE: "employee_contracts:create",
  EMPLOYEE_CONTRACTS_UPDATE: "employee_contracts:update",

  // employee_pay — the office staff's monthly pay (Accounting → Employees payable).
  // `pay` is the money leaving: advances, mark paid, unmark.
  EMPLOYEE_PAY_READ: "employee_pay:read",
  EMPLOYEE_PAY_UPDATE: "employee_pay:update",
  EMPLOYEE_PAY_PAY: "employee_pay:pay",

  // edi_account
  EDI_ACCOUNT_READ: "edi_account:read",
  EDI_ACCOUNT_UPDATE: "edi_account:update",

  // edi_partner
  EDI_PARTNER_READ: "edi_partner:read",
  EDI_PARTNER_UPDATE: "edi_partner:update",
  EDI_PARTNER_DELETE: "edi_partner:delete",

  // edi_setup_request
  EDI_SETUP_REQUEST_READ: "edi_setup_request:read",
  EDI_SETUP_REQUEST_CREATE: "edi_setup_request:create",
  EDI_SETUP_REQUEST_UPDATE: "edi_setup_request:update",

  // edi_tender
  EDI_TENDER_RESPOND: "edi_tender:respond",

  // edi_transaction
  EDI_TRANSACTION_READ: "edi_transaction:read",
  EDI_TRANSACTION_CREATE: "edi_transaction:create",

  // email
  EMAIL_READ: "email:read",
  EMAIL_SEND: "email:send",

  // event_log
  EVENT_LOG_READ: "event_log:read",

  // factoring_integration
  FACTORING_INTEGRATION_READ: "factoring_integration:read",
  FACTORING_INTEGRATION_CREATE: "factoring_integration:create",
  FACTORING_INTEGRATION_UPDATE: "factoring_integration:update",
  FACTORING_INTEGRATION_DELETE: "factoring_integration:delete",

  // feedback
  FEEDBACK_READ: "feedback:read",
  FEEDBACK_DELETE: "feedback:delete",
  FEEDBACK_ACKNOWLEDGE: "feedback:acknowledge",

  // file
  FILE_READ: "file:read",
  FILE_CREATE: "file:create",
  FILE_UPDATE: "file:update",
  FILE_DELETE: "file:delete",

  // financial_type
  FINANCIAL_TYPE_READ: "financial_type:read",
  FINANCIAL_TYPE_CREATE: "financial_type:create",
  FINANCIAL_TYPE_UPDATE: "financial_type:update",
  FINANCIAL_TYPE_DELETE: "financial_type:delete",

  // fuel_card
  FUEL_CARD_READ: "fuel_card:read",
  FUEL_CARD_CREATE: "fuel_card:create",
  FUEL_CARD_UPDATE: "fuel_card:update",
  FUEL_CARD_DELETE: "fuel_card:delete",

  // fuel_stop
  FUEL_STOP_READ: "fuel_stop:read",
  FUEL_STOP_CREATE: "fuel_stop:create",
  FUEL_STOP_UPDATE: "fuel_stop:update",

  // fuel_transaction
  FUEL_TRANSACTION_READ: "fuel_transaction:read",
  FUEL_TRANSACTION_CREATE: "fuel_transaction:create",
  FUEL_TRANSACTION_UPDATE: "fuel_transaction:update",
  FUEL_TRANSACTION_DELETE: "fuel_transaction:delete",

  // general_issue
  GENERAL_ISSUE_READ: "general_issue:read",
  GENERAL_ISSUE_CREATE: "general_issue:create",
  GENERAL_ISSUE_UPDATE: "general_issue:update",
  GENERAL_ISSUE_DELETE: "general_issue:delete",

  // gross_board
  GROSS_BOARD_READ: "gross_board:read",
  GROSS_BOARD_CREATE: "gross_board:create",
  GROSS_BOARD_UPDATE: "gross_board:update",
  GROSS_BOARD_DELETE: "gross_board:delete",

  // import_rule
  IMPORT_RULE_READ: "import_rule:read",
  IMPORT_RULE_CREATE: "import_rule:create",
  IMPORT_RULE_UPDATE: "import_rule:update",
  IMPORT_RULE_DELETE: "import_rule:delete",

  // inspection
  INSPECTION_READ: "inspection:read",
  INSPECTION_CREATE: "inspection:create",
  INSPECTION_UPDATE: "inspection:update",
  INSPECTION_DELETE: "inspection:delete",
  // Sign a roadside inspection's repairs (49 CFR 396.9(d)) — both the caller and
  // the chosen signer need it (docs/guides/fleet/02-truck-inspections-repairs.md).
  INSPECTION_CERTIFY_REPAIRS: "inspection:certify_repairs",

  // fleet_insurance — unit notices, usage reports, policy documents, FMCSA liability
  // watch (docs/guides/fleet/05–07). Coverage terms ride `claim:update`.
  FLEET_INSURANCE_READ: "fleet_insurance:read",
  FLEET_INSURANCE_MANAGE: "fleet_insurance:manage",
  // Download or attach a report's driver schedule (docs/guides/tasks/handoff/17).
  INSURANCE_REPORT_DRIVERS: "insurance_report:drivers",

  // hiring_case — a hiring attempt, the candidate row's pipeline (app/auth/permissions.py;
  // what each one gates: docs/guides/hr/)
  HIRING_CASE_READ: "hiring_case:read",
  HIRING_CASE_CREATE: "hiring_case:create",
  HIRING_CASE_UPDATE: "hiring_case:update",
  HIRING_CASE_OVERRIDE: "hiring_case:override",
  HIRING_CASE_ARCHIVE: "hiring_case:archive",
  HIRING_CASE_HIRE: "hiring_case:hire",
  HIRING_CONSENT_READ: "hiring_consent:read",
  HIRING_CONSENT_SEND: "hiring_consent:send",
  HIRING_APPLICATION_READ: "hiring_application:read",
  HIRING_APPLICATION_UPDATE: "hiring_application:update",
  SCREENING_CHECK_READ: "screening_check:read",
  SCREENING_CHECK_ORDER: "screening_check:order",
  SCREENING_CHECK_DECIDE: "screening_check:decide",
  SCREENING_REPORT_READ: "screening_report:read",
  ADVERSE_ACTION_READ: "adverse_action:read",
  ADVERSE_ACTION_CREATE: "adverse_action:create",
  ADVERSE_ACTION_UPDATE: "adverse_action:update",
  DRUG_TEST_READ: "drug_test:read",
  DRUG_TEST_ORDER: "drug_test:order",
  DRUG_ALCOHOL_RESULT_READ: "drug_alcohol_result:read",
  INSURANCE_NOTICE_SEND: "insurance_notice:send",
  // Settings › Hiring pipeline (docs/guides/hr/11-settings-pipeline.md): the per-position
  // pipeline (steps, rules, scores, insurance, consent email) and the insurer contacts,
  // which save on their own, unversioned.
  HIRING_SETTINGS_READ: "hiring_settings:read",
  HIRING_SETTINGS_UPDATE: "hiring_settings:update",
  INSURANCE_CONTACT_READ: "insurance_contact:read",
  INSURANCE_CONTACT_CREATE: "insurance_contact:create",
  INSURANCE_CONTACT_UPDATE: "insurance_contact:update",
  INSURANCE_CONTACT_DELETE: "insurance_contact:delete",
  SIGNATURE_READ: "signature:read",
  SIGNATURE_SEND: "signature:send",
  SIGNATURE_COUNTERSIGN: "signature:countersign",

  // person — the identity behind hiring cases; merge joins two duplicate records
  PERSON_READ: "person:read",
  PERSON_UPDATE: "person:update",
  PERSON_MERGE: "person:merge",
  /** The full date of birth (the year only without it); also needed to set the DOB or SSN. */
  PERSON_READ_PII: "person:read_pii",
  /** `POST …/persons/{uuid}/reveal-ssn` — every reveal is audited. */
  PERSON_REVEAL_SSN: "person:reveal_ssn",

  // hiring_document — the hiring case's driver qualification file (app/auth/permissions.py)
  HIRING_DOCUMENT_READ: "hiring_document:read",
  HIRING_DOCUMENT_UPDATE: "hiring_document:update",
  HIRING_DOCUMENT_DELETE: "hiring_document:delete",

  // integration
  INTEGRATION_READ: "integration:read",
  INTEGRATION_CREATE: "integration:create",
  INTEGRATION_UPDATE: "integration:update",
  INTEGRATION_DELETE: "integration:delete",

  // interview
  INTERVIEW_READ: "interview:read",
  INTERVIEW_CREATE: "interview:create",
  INTERVIEW_UPDATE: "interview:update",
  INTERVIEW_DELETE: "interview:delete",

  // inventory_asset
  INVENTORY_ASSET_READ: "inventory_asset:read",
  INVENTORY_ASSET_CREATE: "inventory_asset:create",
  INVENTORY_ASSET_UPDATE: "inventory_asset:update",
  INVENTORY_ASSET_DELETE: "inventory_asset:delete",

  // invite:* is gone from the backend catalog — invitations are `member:create`
  // (`/core/members/invitations`, BAC-453). Everything about members is ours and
  // RBAC-gated: the directory (`GET /core/users`, member:read), the role
  // (`PATCH /core/users/{uuid}`, member:update) and company access
  // (`PUT /core/members/{uuid}/companies`, company_access:update). Dev DBs may
  // still carry stale invite rows from before the removal; never gate on them.

  // invoice_settings
  INVOICE_SETTINGS_READ: "invoice_settings:read",
  INVOICE_SETTINGS_CREATE: "invoice_settings:create",
  INVOICE_SETTINGS_UPDATE: "invoice_settings:update",
  INVOICE_SETTINGS_DELETE: "invoice_settings:delete",

  // issue
  ISSUE_READ: "issue:read",
  ISSUE_CREATE: "issue:create",
  ISSUE_UPDATE: "issue:update",
  ISSUE_DELETE: "issue:delete",

  // leave_request
  LEAVE_REQUEST_READ: "leave_request:read",
  LEAVE_REQUEST_CREATE: "leave_request:create",
  LEAVE_REQUEST_DELETE: "leave_request:delete",
  LEAVE_REQUEST_APPROVE: "leave_request:approve",

  // leave_settings
  LEAVE_SETTINGS_CREATE: "leave_settings:create",
  LEAVE_SETTINGS_UPDATE: "leave_settings:update",
  LEAVE_SETTINGS_DELETE: "leave_settings:delete",

  // ledger
  LEDGER_READ: "ledger:read",
  LEDGER_CREATE: "ledger:create",
  LEDGER_UPDATE: "ledger:update",
  LEDGER_DELETE: "ledger:delete",

  // legal_hold — only release is gated; holds start by themselves (handoff 08)
  LEGAL_HOLD_RELEASE: "legal_hold:release",

  // live_board
  LIVE_BOARD_READ: "live_board:read",

  // load
  LOAD_READ: "load:read",
  LOAD_CREATE: "load:create",
  LOAD_UPDATE: "load:update",
  LOAD_DELETE: "load:delete",
  LOAD_APPROVE_STATUS: "load:approve_status",
  LOAD_REQUEST_STATUS_CHANGE: "load:request_status_change",

  // lock
  LOCK_FORCE_RELEASE: "lock:force_release",

  // mail_security — organization-level inbound mail scanning (docs/guides/cyber_sec/
  // mail-security-frontend.md): read = org policy / lists, the org verdict log (shadow
  // included), org stats, the digest's example + top blocked domains; manage = edit the
  // org policy and lists, act on members' verdicts, org advisories. Admins / owners hold
  // both. A user's OWN mailbox is `personal_integration:read` / `:update`.
  MAIL_SECURITY_READ: "mail_security:read",
  MAIL_SECURITY_MANAGE: "mail_security:manage",

  // maintenance
  MAINTENANCE_READ: "maintenance:read",
  MAINTENANCE_CREATE: "maintenance:create",
  MAINTENANCE_UPDATE: "maintenance:update",
  MAINTENANCE_DELETE: "maintenance:delete",

  // member — the organization's members (`GET /core/users` + query-config,
  // `PATCH /core/users/{uuid} { role_uuid }`). `member:create` gates every
  // invitation route (`/core/members/invitations`: create, list, resend,
  // revoke — BAC-453); `member:delete` is `DELETE /core/users/{uuid}` (revoke
  // the member's access in the selected companies), which no screen calls yet.
  MEMBER_READ: "member:read",
  MEMBER_CREATE: "member:create",
  MEMBER_UPDATE: "member:update",
  MEMBER_DELETE: "member:delete",

  // note
  NOTE_READ: "note:read",
  NOTE_CREATE: "note:create",
  NOTE_UPDATE: "note:update",
  NOTE_DELETE: "note:delete",

  // offboarding
  OFFBOARDING_READ: "offboarding:read",
  OFFBOARDING_UPDATE: "offboarding:update",
  OFFBOARDING_START: "offboarding:start",

  // offboarding_template
  OFFBOARDING_TEMPLATE_READ: "offboarding_template:read",
  OFFBOARDING_TEMPLATE_CREATE: "offboarding_template:create",
  OFFBOARDING_TEMPLATE_UPDATE: "offboarding_template:update",
  OFFBOARDING_TEMPLATE_DELETE: "offboarding_template:delete",

  // onboarding
  ONBOARDING_READ: "onboarding:read",
  ONBOARDING_UPDATE: "onboarding:update",
  ONBOARDING_COMPLETE: "onboarding:complete",

  // onboarding_template
  ONBOARDING_TEMPLATE_READ: "onboarding_template:read",
  ONBOARDING_TEMPLATE_CREATE: "onboarding_template:create",
  ONBOARDING_TEMPLATE_UPDATE: "onboarding_template:update",
  ONBOARDING_TEMPLATE_DELETE: "onboarding_template:delete",

  // owner_contracts
  OWNER_CONTRACTS_READ: "owner_contracts:read",
  OWNER_CONTRACTS_CREATE: "owner_contracts:create",
  OWNER_CONTRACTS_UPDATE: "owner_contracts:update",
  OWNER_CONTRACTS_DELETE: "owner_contracts:delete",

  // payroll_settings
  PAYROLL_SETTINGS_READ: "payroll_settings:read",
  PAYROLL_SETTINGS_CREATE: "payroll_settings:create",
  PAYROLL_SETTINGS_UPDATE: "payroll_settings:update",
  PAYROLL_SETTINGS_DELETE: "payroll_settings:delete",

  // personal_integration — the user-scoped twin of integration:* (granted to
  // every role): connecting/managing YOUR OWN calendar, mailbox or Zoom.
  PERSONAL_INTEGRATION_READ: "personal_integration:read",
  PERSONAL_INTEGRATION_CREATE: "personal_integration:create",
  PERSONAL_INTEGRATION_UPDATE: "personal_integration:update",
  PERSONAL_INTEGRATION_DELETE: "personal_integration:delete",

  // lead — a hiring source's lead webhook (open it, rotate its secret, send a
  // test lead) needs `lead:create` (BAC-546).
  LEAD_CREATE: "lead:create",
  // pipeline
  PIPELINE_READ: "pipeline:read",
  PIPELINE_CREATE: "pipeline:create",
  PIPELINE_UPDATE: "pipeline:update",
  PIPELINE_DELETE: "pipeline:delete",

  // place
  PLACE_READ: "place:read",
  PLACE_CREATE: "place:create",
  PLACE_UPDATE: "place:update",
  PLACE_DELETE: "place:delete",

  // procedure
  PROCEDURE_READ: "procedure:read",
  PROCEDURE_CREATE: "procedure:create",
  PROCEDURE_UPDATE: "procedure:update",
  PROCEDURE_DELETE: "procedure:delete",

  // pti
  PTI_READ: "pti:read",
  PTI_CREATE: "pti:create",
  PTI_UPDATE: "pti:update",
  PTI_DELETE: "pti:delete",

  // referral_reward
  REFERRAL_REWARD_READ: "referral_reward:read",
  REFERRAL_REWARD_PAY: "referral_reward:pay",

  // referral_settings
  REFERRAL_SETTINGS_READ: "referral_settings:read",
  REFERRAL_SETTINGS_CREATE: "referral_settings:create",
  REFERRAL_SETTINGS_UPDATE: "referral_settings:update",
  REFERRAL_SETTINGS_DELETE: "referral_settings:delete",

  // reminder
  REMINDER_READ: "reminder:read",
  REMINDER_CREATE: "reminder:create",
  REMINDER_UPDATE: "reminder:update",
  REMINDER_DELETE: "reminder:delete",

  // report
  REPORT_READ: "report:read",

  // role
  ROLE_READ: "role:read",
  ROLE_CREATE: "role:create",
  ROLE_UPDATE: "role:update",
  ROLE_DELETE: "role:delete",

  // safety_event — driver events & coaching (handoff 10)
  SAFETY_EVENT_READ: "safety_event:read",
  SAFETY_EVENT_REVIEW: "safety_event:review",
  SAFETY_EVENT_MEDIA: "safety_event:media",
  DISCIPLINE_LADDER_MANAGE: "discipline_ladder:manage",
  // training — lesson catalog, training rules, assign / record / excuse a lesson (handoff safety 15)
  TRAINING_MANAGE: "training:manage",

  // pay_decision — Safety › Pay decisions (handoff safety 11): read (accountants too) / decide
  PAY_DECISION_READ: "pay_decision:read",
  PAY_DECISION_APPROVE: "pay_decision:approve",
  // pay_rule — Settings › Safety: inspection pay rules, pay decision settings, driver's share
  // settings, lease charge-back lists (handoff safety 12, wave 2)
  PAY_RULE_MANAGE: "pay_rule:manage",

  // citation — Safety › Tickets, conviction notices, license holds, CDL disqualifications
  // (handoff safety 14, S6): read / create-edit-delete-result-MVR entry / ticket settings
  CITATION_READ: "citation:read",
  CITATION_MANAGE: "citation:manage",
  CITATION_SETTINGS: "citation:settings",
  // cdl_disqualification — record a license action, confirm / clear a disqualification,
  // attach proof of reinstatement (handoff safety 14)
  CDL_DISQUALIFICATION_RECORD: "cdl_disqualification:record",

  // sms_percentile — the carrier's own SMS percentiles (Safety › SMS outlook › Safety record)
  SMS_PERCENTILE_UPDATE: "sms_percentile:update",

  // sop — the SOP library (handoff 20): a department's manager publishes its own SOPs
  // without this; `sop:publish` publishes, reviews and retires any SOP and moves one
  // to another department (owner, admin).
  SOP_PUBLISH: "sop:publish",

  // submissions
  SUBMISSIONS_READ: "submissions:read",
  SUBMISSIONS_CREATE: "submissions:create",
  SUBMISSIONS_UPDATE: "submissions:update",
  SUBMISSIONS_DELETE: "submissions:delete",

  // system_call_type
  SYSTEM_CALL_TYPE_READ: "system_call_type:read",
  SYSTEM_CALL_TYPE_CREATE: "system_call_type:create",
  SYSTEM_CALL_TYPE_UPDATE: "system_call_type:update",
  SYSTEM_CALL_TYPE_DELETE: "system_call_type:delete",

  // system_job — always-on background jobs (GET /core/system-jobs; docs/guides/hr/12).
  SYSTEM_JOB_READ: "system_job:read",
  SYSTEM_JOB_RUN: "system_job:run",

  // tags
  TAGS_READ: "tags:read",
  TAGS_CREATE: "tags:create",
  TAGS_UPDATE: "tags:update",
  TAGS_DELETE: "tags:delete",

  // task — the company task board (BAC-425). An office surface: admin /
  // manager hold everything, dispatcher / safety / updater / accountant read,
  // create and update; drivers hold none.
  TASK_READ: "task:read",
  TASK_CREATE: "task:create",
  TASK_UPDATE: "task:update",
  TASK_DELETE: "task:delete",

  // task_column — add / rename / reorder / delete the board's columns.
  TASK_COLUMN_MANAGE: "task_column:manage",

  // telegram — the AI agent's Telegram tools (§2.19); caller's own account only
  TELEGRAM_READ: "telegram:read",
  TELEGRAM_SEND: "telegram:send",

  // toll
  TOLL_READ: "toll:read",
  TOLL_CREATE: "toll:create",
  TOLL_UPDATE: "toll:update",
  TOLL_DELETE: "toll:delete",

  // toll_device
  TOLL_DEVICE_READ: "toll_device:read",
  TOLL_DEVICE_CREATE: "toll_device:create",
  TOLL_DEVICE_UPDATE: "toll_device:update",
  TOLL_DEVICE_DELETE: "toll_device:delete",

  // tracking_position
  TRACKING_POSITION_READ: "tracking_position:read",
  TRACKING_POSITION_WRITE: "tracking_position:write",

  // trailer
  TRAILER_READ: "trailer:read",
  TRAILER_CREATE: "trailer:create",
  TRAILER_UPDATE: "trailer:update",
  TRAILER_DELETE: "trailer:delete",
  TRAILER_ASSIGN: "trailer:assign",

  // trip
  TRIP_READ: "trip:read",
  TRIP_CREATE: "trip:create",
  TRIP_UPDATE: "trip:update",
  TRIP_DELETE: "trip:delete",
  TRIP_DISPATCH: "trip:dispatch",
  TRIP_OVERRIDE_LINEHAUL: "trip:override_linehaul",

  // truck
  TRUCK_READ: "truck:read",
  TRUCK_CREATE: "truck:create",
  TRUCK_UPDATE: "truck:update",
  TRUCK_DELETE: "truck:delete",
  TRUCK_ASSIGN: "truck:assign",

  // vendor
  VENDOR_READ: "vendor:read",
  VENDOR_CREATE: "vendor:create",
  VENDOR_UPDATE: "vendor:update",
  VENDOR_DELETE: "vendor:delete",

  // voice
  VOICE_READ: "voice:read",
  VOICE_CREATE: "voice:create",
  VOICE_UPDATE: "voice:update",
  VOICE_DELETE: "voice:delete",
  VOICE_CALL: "voice:call",

  // work_order
  WORK_ORDER_READ: "work_order:read",
  // yard_visit — Fleet › Yard visits and the yard checklists (handoff 16, S9)
  YARD_VISIT_READ: "yard_visit:read",
  YARD_VISIT_MANAGE: "yard_visit:manage",
  WORK_ORDER_CREATE: "work_order:create",
  WORK_ORDER_UPDATE: "work_order:update",
  WORK_ORDER_DELETE: "work_order:delete",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/**
 * System role slugs from the DB seed (`scripts/create_roles_permissions.py`,
 * `slug = name`) — the vocabulary of `MeOrgContextResponse.role.slug`, which is
 * `null` for a custom role. There is no `owner` role: the organization's
 * principal is an `admin`.
 */
export const ROLES = {
  ADMIN: "admin",
  MANAGER: "manager",
  OWNER_OPERATOR: "owner_operator",
  DRIVER: "driver",
  DISPATCHER: "dispatcher",
  SAFETY_PERSONNEL: "safety_personnel",
  UPDATER: "updater",
  ACCOUNTANT: "accountant",
} as const;

export type KnownRole = (typeof ROLES)[keyof typeof ROLES];

/**
 * Role descriptions from the backend seed (`# Define roles and their permissions`).
 * For UI labels / admin copy — not for authorization (use `PERMISSIONS` + server checks).
 * The role → permission[] matrix stays on the backend only to avoid drift.
 */
export const ROLE_DESCRIPTIONS: Record<KnownRole, string> = {
  admin: "Administrator role with full access to tracking credentials and fleet management",
  manager: "Manager role with heightened permissions including fleet management and invitations",
  owner_operator:
    "Owner-operator role - a driver who owns their truck, with access to their own loads, pay and equipment",
  driver:
    "Driver role with limited permissions - can read and update loads but not create or delete",
  dispatcher: "Dispatcher role with permissions to manage loads and view fleet information",
  safety_personnel: "Safety Personnel role focused on claims and compliance management",
  updater: "Updater role with permissions to update records but limited create/delete access",
  accountant: "Accountant role focused on receivables, payables, payroll and billing",
};

/**
 * The organization role's slug (`MeOrgContextResponse.role.slug`). Wider than `KnownRole`: a
 * custom role carries its own `org-…` slug (or none).
 */
export type Role = string;
