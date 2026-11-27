import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import type { QueryScope } from "@/shared/api/create-query-keys";
import { companyFactorsApi } from "../api/company-factors";
import { factoringCompanyFactorsKeys } from "../api/query-keys";
import type {
  CompanyFactorCreate,
  CompanyFactorRead,
  PageCompanyFactorRead,
  CompanyFactorUpdate,
} from "@/shared/api/generated/models";

export const useCreateCompanyFactorMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: CompanyFactorCreate) => companyFactorsApi.createCompanyFactor(data),
    onSuccess: (res) => {
      queryClient.setQueryData(
        factoringCompanyFactorsKeys.detail(scopeKey, res.factor.uuid),
        res.factor,
      );
      void queryClient.invalidateQueries({
        queryKey: factoringCompanyFactorsKeys.all(scopeKey),
      });
    },
  });
};

export const useUpdateCompanyFactorMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ factorUuid, data }: { factorUuid: string; data: CompanyFactorUpdate }) =>
      companyFactorsApi.updateCompanyFactor(factorUuid, data),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(
        factoringCompanyFactorsKeys.detail(scopeKey, variables.factorUuid),
        updated,
      );
      void queryClient.invalidateQueries({
        queryKey: factoringCompanyFactorsKeys.all(scopeKey),
      });
    },
  });
};

/**
 * Make a factor `companyUuid`'s default — a company uuid (`useSingleCompanyId()`
 * on the per-company factoring page), never the scope key. The response's
 * `default_for_companies` covers the SELECTED companies, so it is written into
 * the detail cache under the same scope key; the company's previous default
 * lost the flag in the same transaction, so the whole list is invalidated,
 * not just the promoted row.
 */
export const useSetDefaultCompanyFactorMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ factorUuid, companyUuid }: { factorUuid: string; companyUuid: string }) =>
      companyFactorsApi.setDefaultCompanyFactor(factorUuid, companyUuid),
    onSuccess: (updated, { factorUuid }) => {
      queryClient.setQueryData(factoringCompanyFactorsKeys.detail(scopeKey, factorUuid), updated);
      void queryClient.invalidateQueries({
        queryKey: factoringCompanyFactorsKeys.all(scopeKey),
      });
    },
  });
};

export const useDeleteCompanyFactorMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (factorUuid: string) => companyFactorsApi.deleteCompanyFactor(factorUuid),
    onSuccess: (_void, factorUuid) => {
      queryClient.removeQueries({
        queryKey: factoringCompanyFactorsKeys.detail(scopeKey, factorUuid),
      });
      void queryClient.invalidateQueries({
        queryKey: factoringCompanyFactorsKeys.all(scopeKey),
      });
    },
  });
};

export const useUploadCompanyFactorLogoMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ factorUuid, logo }: { factorUuid: string; logo: File }) =>
      companyFactorsApi.uploadCompanyFactorLogo(factorUuid, logo),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(
        factoringCompanyFactorsKeys.detail(scopeKey, variables.factorUuid),
        updated,
      );
      queryClient.setQueryData(
        factoringCompanyFactorsKeys.list(scopeKey),
        (old: PageCompanyFactorRead | undefined) => {
          if (!old) return old;
          return {
            ...old,
            items: (old.items ?? []).map((f: CompanyFactorRead) =>
              f.uuid === variables.factorUuid ? { ...f, ...updated } : f,
            ),
          };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: factoringCompanyFactorsKeys.all(scopeKey),
      });
    },
  });
};

/** Shared cache write for the image mutations — a partial patch, or a whole row. */
const patchFactorAsset = (
  queryClient: ReturnType<typeof useQueryClient>,
  scopeKey: QueryScope,
  factorUuid: string,
  patch: Partial<CompanyFactorRead>,
) => {
  queryClient.setQueryData(
    factoringCompanyFactorsKeys.detail(scopeKey, factorUuid),
    (old: CompanyFactorRead | undefined) => (old ? { ...old, ...patch } : old),
  );
  queryClient.setQueryData(
    factoringCompanyFactorsKeys.list(scopeKey),
    (old: PageCompanyFactorRead | undefined) => {
      if (!old) return old;
      return {
        ...old,
        items: (old.items ?? []).map((f: CompanyFactorRead) =>
          f.uuid === factorUuid ? { ...f, ...patch } : f,
        ),
      };
    },
  );
  void queryClient.invalidateQueries({ queryKey: factoringCompanyFactorsKeys.all(scopeKey) });
};

export const useDeleteCompanyFactorLogoMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (factorUuid: string) => companyFactorsApi.deleteCompanyFactorLogo(factorUuid),
    // The endpoint answers with the updated row, so the cache takes what the
    // server actually stored rather than a guessed `logo_url: null`.
    onSuccess: (updated, factorUuid) =>
      patchFactorAsset(queryClient, scopeKey, factorUuid, updated),
  });
};

export const useDeleteCompanyFactorStampMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (factorUuid: string) => companyFactorsApi.deleteCompanyFactorStamp(factorUuid),
    onSuccess: (updated, factorUuid) =>
      patchFactorAsset(queryClient, scopeKey, factorUuid, updated),
  });
};

export const useUploadCompanyFactorStampMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ factorUuid, stamp }: { factorUuid: string; stamp: File }) =>
      companyFactorsApi.uploadCompanyFactorStamp(factorUuid, stamp),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(
        factoringCompanyFactorsKeys.detail(scopeKey, variables.factorUuid),
        updated,
      );
      queryClient.setQueryData(
        factoringCompanyFactorsKeys.list(scopeKey),
        (old: PageCompanyFactorRead | undefined) => {
          if (!old) return old;
          return {
            ...old,
            items: (old.items ?? []).map((f: CompanyFactorRead) =>
              f.uuid === variables.factorUuid ? { ...f, ...updated } : f,
            ),
          };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: factoringCompanyFactorsKeys.all(scopeKey),
      });
    },
  });
};
