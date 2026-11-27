"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey, useSingleCompanyId } from "@/shared/tenancy";

import { ediAccountApi } from "../api/account";
import { ediAccountKeys, ediPartnersKeys } from "../api/query-keys";

/** Idempotent — a double-click just re-runs the same upsert. Runs inline. */
export function useSyncAccountRelationshipsMutation() {
  const scopeKey = useScopeKey();
  const companyUuid = useSingleCompanyId();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => {
      // Unreachable: the action lives in `AccountPage`, under `RequireSingleCompany`.
      // A guard, not a fallback.
      if (!companyUuid) throw new Error("EDI relationship sync needs one company");
      return ediAccountApi.syncEdiAccountRelationships(companyUuid);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ediAccountKeys.all(scopeKey) });
      void queryClient.invalidateQueries({ queryKey: ediPartnersKeys.all(scopeKey) });
    },
  });
}
