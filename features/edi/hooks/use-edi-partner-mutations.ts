"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { ediPartnersApi } from "../api/partners";
import { ediPartnersKeys } from "../api/query-keys";

const useInvalidateEdiPartners = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: ediPartnersKeys.all(scopeKey) });
};

/**
 * Upload the partner's mark. The response carries the partner with its new
 * `logo_url`, but the invalidation is what the board card repaints from: it
 * drops the whole `ediPartnersKeys.all` prefix, which the list and the open
 * detail both hang off.
 */
export function useUploadEdiPartnerLogoMutation() {
  const invalidate = useInvalidateEdiPartners();
  return useMutation({
    mutationFn: ({ uuid, logo }: { uuid: string; logo: File }) =>
      ediPartnersApi.uploadEdiPartnerLogo(uuid, logo),
    onSuccess: invalidate,
  });
}

/** Remove it. Idempotent server-side, so nothing here checks for one first. */
export function useDeleteEdiPartnerLogoMutation() {
  const invalidate = useInvalidateEdiPartners();
  return useMutation({
    mutationFn: (uuid: string) => ediPartnersApi.deleteEdiPartnerLogo(uuid),
    onSuccess: invalidate,
  });
}

/** Soft delete — the ledger keeps its `partner_id` so history stays readable. */
export function useDeleteEdiPartnerMutation() {
  const invalidate = useInvalidateEdiPartners();
  return useMutation({
    mutationFn: (uuid: string) => ediPartnersApi.deleteEdiPartner(uuid),
    onSuccess: invalidate,
  });
}
