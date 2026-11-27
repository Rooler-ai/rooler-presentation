import {
  templatesCompanyListCompanyTemplates,
  templatesCompanyGetCompanyTemplate,
  templatesCompanyCreateCompanyTemplateEndpoint,
  templatesCompanyUpdateCompanyTemplateEndpoint,
} from "@/shared/api/generated/templates-company/templates-company";
import type {
  CompanyTemplateCreate,
  CompanyTemplateCreateResponse,
  CompanyTemplateListResponse,
  CompanyTemplateRead,
  CompanyTemplateUpdate,
  TemplatesCompanyListCompanyTemplatesParams,
} from "@/shared/api/generated/models";

const listCompanyTemplates = async (
  params: TemplatesCompanyListCompanyTemplatesParams = {},
): Promise<CompanyTemplateListResponse> => {
  return templatesCompanyListCompanyTemplates(params);
};

const getCompanyTemplate = async (
  company_template_uuid: string,
): Promise<CompanyTemplateRead> => {
  return templatesCompanyGetCompanyTemplate(company_template_uuid);
};

const createCompanyTemplate = async (
  data: CompanyTemplateCreate,
): Promise<CompanyTemplateCreateResponse> => {
  return templatesCompanyCreateCompanyTemplateEndpoint(data);
};

const updateCompanyTemplate = async (
  company_template_uuid: string,
  data: CompanyTemplateUpdate,
): Promise<CompanyTemplateRead> => {
  return templatesCompanyUpdateCompanyTemplateEndpoint(company_template_uuid, data);
};

export const companyTemplatesApi = {
  listCompanyTemplates,
  getCompanyTemplate,
  createCompanyTemplate,
  updateCompanyTemplate,
};
