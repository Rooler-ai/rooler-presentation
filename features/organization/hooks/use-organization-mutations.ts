"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";
import { useScopeKey } from "@/shared/tenancy";
import type { CompanyRead } from "@/shared/api/generated/models";

import { organizationApi, type CompanyCreate, type CompanyUpdate } from "../api/organization-api";
import { organizationKeys } from "../api/query-keys";
import type { OrganizationUpdate } from "../api/organization-api";

/** `PATCH /core/organization` (owner/admin) — refresh the summary on success. */
export const useUpdateOrganizationMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (data: OrganizationUpdate) => organizationApi.updateOrganization(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: organizationKeys.summary(scopeKey) });
    },
  });
};

export type CompanyWriteResult = {
  company: CompanyRead;
  /**
   * The staged logo's upload error, when the scalar write succeeded but the
   * upload didn't — the caller reports it as a partial success. Never set
   * together with a rejected mutation.
   */
  logoError: unknown;
};

/** The logo endpoint needs a uuid, so the staged file uploads AFTER the write. */
const uploadLogoSafely = async (companyUuid: string, logo: File | null): Promise<unknown> => {
  if (!logo) return null;
  try {
    await organizationApi.uploadCompanyLogo(companyUuid, logo);
    return null;
  } catch (error) {
    return error;
  }
};

/**
 * `POST /companies` + optional staged logo. A failed upload must NOT reject
 * the mutation — the company already exists, so rejecting would skip the
 * cache invalidation, mislabel the toast and invite a duplicating resubmit.
 * The creator is granted access to the new company, so the auth-me context
 * (`me.companies` — the header picker, `useSelectedCompanies()` under all,
 * `CompanyField` options) is re-read too: the company shows up without a reload.
 */
export const useCreateCompanyMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: async ({
      data,
      logo,
    }: {
      data: CompanyCreate;
      logo: File | null;
    }): Promise<CompanyWriteResult> => {
      const { company } = await organizationApi.createCompany(data);
      return { company, logoError: await uploadLogoSafely(company.uuid, logo) };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: organizationKeys.all(scopeKey) });
      void queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
    },
  });
};

export const useUpdateCompanyMutation = (companyUuid: string) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: async ({
      data,
      logo,
    }: {
      data: CompanyUpdate;
      logo: File | null;
    }): Promise<CompanyWriteResult> => {
      const { company } = await organizationApi.updateCompany(companyUuid, data);
      return { company, logoError: await uploadLogoSafely(companyUuid, logo) };
    },
    onSuccess: ({ company }: CompanyWriteResult) => {
      queryClient.setQueryData(organizationKeys.company(scopeKey, companyUuid), company);
      // The summary embeds name/phone/email per company — keep the list fresh.
      void queryClient.invalidateQueries({ queryKey: organizationKeys.summary(scopeKey) });
      // The logo (if uploaded) isn't part of the PATCH response — refetch the
      // detail so the new logo_url lands.
      void queryClient.invalidateQueries({
        queryKey: organizationKeys.company(scopeKey, companyUuid),
      });
      // The header picker and every company chooser read name / logo off the
      // auth-me context.
      void queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
    },
  });
};
