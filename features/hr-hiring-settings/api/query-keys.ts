/**
 * Hiring-pipeline settings TanStack Query key factory — public contract
 * (docs/guides/hr/11-settings-pipeline.md).
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

import type { HiringPositionType } from "../model/types";

const base = createQueryKeys("hr-hiring-settings");

export const hrHiringSettingsKeys = {
  ...base,
  /** Every position type's settings — what a save / contact change invalidates. */
  settingsAll: (scopeKey: QueryScope) => base.sub(scopeKey, "pipeline"),
  /** `GET /hr/hiring/settings/hiring-pipeline?position_type=`. */
  settings: (scopeKey: QueryScope, positionType: HiringPositionType) =>
    base.sub(scopeKey, "pipeline", positionType),
  /** `GET /hr/hiring/settings/insurance-contacts` (company-wide, not per position). */
  contacts: (scopeKey: QueryScope) => base.sub(scopeKey, "insurance-contacts"),
  /** `GET /hr/hiring/settings/screening-agencies` (company-wide). */
  screeningAgencies: (scopeKey: QueryScope) => base.sub(scopeKey, "screening-agencies"),
  /** `GET /hr/hiring/settings/consent-templates` (company-wide, current versions). */
  consentTemplates: (scopeKey: QueryScope) => base.sub(scopeKey, "consent-templates"),
  /** `GET /hr/hiring/settings/application-form` (company-wide, read-only definition). */
  applicationForm: (scopeKey: QueryScope) => base.sub(scopeKey, "application-form"),
  /** `GET /hr/hiring/forms/quick-apply` (per company; carries the sms / privacy refs). */
  quickApplyForm: (scopeKey: QueryScope) => base.sub(scopeKey, "quick-apply-form"),
  /** `GET /hr/hiring/settings/company` (per company, every position type). */
  company: (scopeKey: QueryScope) => base.sub(scopeKey, "company"),
};
