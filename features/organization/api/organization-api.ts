/**
 * Thin adapter over the orval-generated organization + companies clients
 * (single fix-point if the backend relocates the tags). Org identity lives at
 * `/core/organization`; company CRUD at `/core/companies/*` — both are
 * org-scoped, gated by membership (reads) and the owner/admin role (writes).
 */
import {
  organizationGetOrganization,
  organizationUpdateOrganization,
} from "@/shared/api/generated/organization/organization";
import {
  companiesActivateCompany,
  companiesCreateCompany,
  companiesDeactivateCompany,
  companiesGetCompany,
  companiesUpdateCompany,
  companiesUploadCompanyLogo,
} from "@/shared/api/generated/companies/companies";
import type {
  CompanyCreate,
  CompanyUpdate,
  OrganizationUpdate,
} from "@/shared/api/generated/models";

export const organizationApi = {
  getOrganization: () => organizationGetOrganization(),
  updateOrganization: (data: OrganizationUpdate) => organizationUpdateOrganization(data),
  getCompany: (companyUuid: string) => companiesGetCompany(companyUuid),
  createCompany: (data: CompanyCreate) => companiesCreateCompany(data),
  updateCompany: (companyUuid: string, data: CompanyUpdate) =>
    companiesUpdateCompany(companyUuid, data),
  uploadCompanyLogo: (companyUuid: string, logo: File) =>
    companiesUploadCompanyLogo(companyUuid, { logo }),
  activateCompany: (companyUuid: string) => companiesActivateCompany(companyUuid),
  deactivateCompany: (companyUuid: string) => companiesDeactivateCompany(companyUuid),
};

export type {
  CompanyCreate,
  CompanyRead,
  CompanyUpdate,
  OrganizationCompanySummary,
  OrganizationSummaryRead,
  OrganizationUpdate,
} from "@/shared/api/generated/models";
