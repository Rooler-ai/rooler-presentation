import {
  accountingFactoringSettingsGetFactoringSettings,
  accountingFactoringSettingsSaveFactoringSettings,
} from "@/shared/api/generated/accounting-factoring-settings/accounting-factoring-settings";
import type { CompanyFactoringSettingsRead } from "@/shared/api/generated/models";

import { normalizeCompanyFactorRead } from "../lib/normalize-company-factor-read";

/**
 * The one place the generated factoring-settings operations are named, so a
 * backend rename of the tag touches this file only.
 */
const normalize = (read: CompanyFactoringSettingsRead): CompanyFactoringSettingsRead => ({
  ...read,
  default_factor: read.default_factor ? normalizeCompanyFactorRead(read.default_factor) : null,
});

/** One company's default factor (`null` = no default); never 404s. */
const getFactoringSettings = async (companyUuid: string): Promise<CompanyFactoringSettingsRead> =>
  normalize(await accountingFactoringSettingsGetFactoringSettings({ company_uuid: companyUuid }));

/**
 * Set or clear one company's default factor. The body is `extra="forbid"` on
 * the backend, so it carries exactly these two keys; `null` clears it.
 */
const saveFactoringSettings = async (
  companyUuid: string,
  defaultFactorUuid: string | null,
): Promise<CompanyFactoringSettingsRead> =>
  normalize(
    await accountingFactoringSettingsSaveFactoringSettings({
      company_uuid: companyUuid,
      default_factor_uuid: defaultFactorUuid,
    }),
  );

export const factoringSettingsApi = { getFactoringSettings, saveFactoringSettings };
