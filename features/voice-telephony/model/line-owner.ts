import { companyUuidSchema } from "@/shared/tenancy";

/** What an organization-wide line is called in the "Owned by" select and column. */
export const ORGANIZATION_OWNER_LABEL = "Organization";

/**
 * "Owned by" of a BYO number / trunk: `""` = the organization (every company
 * dials from it), a uuid = that one company. Optional — the organization is a
 * valid owner whatever the selection.
 */
export const lineOwnerSchema = companyUuidSchema(false);

/**
 * The request's `company_uuid`: the company, or nothing for an organization
 * line. NOT `withCompanyUuid` — that drops the page's one company (the
 * backend's create default), but here an absent field means "organization",
 * so a company owner is always sent.
 */
export const lineOwnerToRequest = (companyUuid: string): string | undefined =>
  companyUuid.trim() === "" ? undefined : companyUuid;
