import {
  factoringCompanyFactorsListFactors,
  factoringCompanyFactorsCreateFactor,
  factoringCompanyFactorsGetFactor,
  factoringCompanyFactorsUpdateFactor,
  factoringCompanyFactorsDeleteFactor,
  factoringCompanyFactorsUploadFactorLogo,
  factoringCompanyFactorsUploadFactorStamp,
  factoringCompanyFactorsDeleteFactorLogo,
  factoringCompanyFactorsDeleteFactorStamp,
  factoringCompanyFactorsSetDefaultFactor,
} from "@/shared/api/generated/factoring-company-factors/factoring-company-factors";
import type {
  CompanyFactorCreate,
  CompanyFactorCreateResponse,
  PageCompanyFactorRead,
  CompanyFactorRead,
  CompanyFactorUpdate,
} from "@/shared/api/generated/models";

import { normalizeCompanyFactorRead } from "../lib/normalize-company-factor-read";

/** Querykit `{ items, meta }` envelope — the endpoint no longer returns `{ factors }`. */
const listCompanyFactors = async (): Promise<PageCompanyFactorRead> => {
  const data = await factoringCompanyFactorsListFactors();
  return {
    ...data,
    items: (data.items ?? []).map((f) => normalizeCompanyFactorRead(f)),
  };
};

const getCompanyFactor = async (factor_uuid: string): Promise<CompanyFactorRead> => {
  const data = await factoringCompanyFactorsGetFactor(factor_uuid);
  return normalizeCompanyFactorRead(data);
};

const createCompanyFactor = async (
  data: CompanyFactorCreate,
): Promise<CompanyFactorCreateResponse> => {
  const response = await factoringCompanyFactorsCreateFactor(data);
  return {
    ...response,
    factor: normalizeCompanyFactorRead(response.factor),
  };
};

const updateCompanyFactor = async (
  factor_uuid: string,
  data: CompanyFactorUpdate,
): Promise<CompanyFactorRead> => {
  const response = await factoringCompanyFactorsUpdateFactor(factor_uuid, data);
  return normalizeCompanyFactorRead(response);
};

const deleteCompanyFactor = async (factor_uuid: string): Promise<void> => {
  await factoringCompanyFactorsDeleteFactor(factor_uuid);
};

const uploadCompanyFactorLogo = async (
  factor_uuid: string,
  logo: File,
): Promise<CompanyFactorRead> => {
  const response = await factoringCompanyFactorsUploadFactorLogo(factor_uuid, {
    logo,
  });
  return normalizeCompanyFactorRead(response);
};

const uploadCompanyFactorStamp = async (
  factor_uuid: string,
  stamp: File,
): Promise<CompanyFactorRead> => {
  const response = await factoringCompanyFactorsUploadFactorStamp(factor_uuid, {
    stamp,
  });
  return normalizeCompanyFactorRead(response);
};

/*
 * Removal answers with the updated row rather than 204 (BAC-417), so the
 * callers refresh the factor from the response instead of a follow-up GET.
 * Idempotent by contract: a factor with nothing stored succeeds.
 */
const deleteCompanyFactorLogo = async (factor_uuid: string): Promise<CompanyFactorRead> => {
  const response = await factoringCompanyFactorsDeleteFactorLogo(factor_uuid);
  return normalizeCompanyFactorRead(response);
};

const deleteCompanyFactorStamp = async (factor_uuid: string): Promise<CompanyFactorRead> => {
  const response = await factoringCompanyFactorsDeleteFactorStamp(factor_uuid);
  return normalizeCompanyFactorRead(response);
};

/**
 * Make a factor ONE company's default (`POST /factoring/factors/{uuid}/set-default
 * ?company_uuid=`): the query names the company (422 without it under several). Factors are org-wide and each company picks its own default — or none at all:
 * nothing is promoted automatically, and a company without a default cannot create an
 * AR batch without naming a factor (422). The response's `default_for_companies` is
 * resolved against the request's selection.
 */
const setDefaultCompanyFactor = async (
  factor_uuid: string,
  company_uuid: string,
): Promise<CompanyFactorRead> => {
  // Always named, even under one selected company: the default is kept per
  // company, so the request never depends on what the header resolves to.
  const response = await factoringCompanyFactorsSetDefaultFactor(factor_uuid, { company_uuid });
  return normalizeCompanyFactorRead(response);
};

export const companyFactorsApi = {
  listCompanyFactors,
  getCompanyFactor,
  createCompanyFactor,
  updateCompanyFactor,
  deleteCompanyFactor,
  uploadCompanyFactorLogo,
  uploadCompanyFactorStamp,
  deleteCompanyFactorLogo,
  deleteCompanyFactorStamp,
  setDefaultCompanyFactor,
};
