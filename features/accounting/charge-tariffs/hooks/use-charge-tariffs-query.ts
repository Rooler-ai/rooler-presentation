"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useInfiniteListQuery } from "@/shared/api/create-infinite-query";
import {
  accountingChargeTariffsGetTariff,
  accountingChargeTariffsListCandidates,
  accountingChargeTariffsListTariffs,
  accountingChargeTariffsPreview,
} from "@/shared/api/generated/accounting-charge-tariffs/accounting-charge-tariffs";
import type { AccountingChargeTariffsListTariffsParams } from "@/shared/api/generated/models";

import { chargeTariffKeys } from "../api/query-keys";

/** List params minus the cursor field the hook manages itself. */
export type ChargeTariffsQueryParams = Omit<AccountingChargeTariffsListTariffsParams, "page">;

/** Infinite charge-tariffs list over the unified `{ items, meta }` envelope. */
export const useInfiniteChargeTariffsQuery = (params: ChargeTariffsQueryParams = {}) => {
  const scopeKey = useScopeKey();
  const limit = params.limit ?? 50;

  return useInfiniteListQuery({
    queryKey: chargeTariffKeys.list(scopeKey, { ...params, limit }),
    queryFn: (page) => accountingChargeTariffsListTariffs({ ...params, limit, page }),
    cutoff: "total",
    enabled: Boolean(scopeKey),
  });
};

/** Single tariff; disabled until one is selected. */
export const useChargeTariffDetailQuery = (tariffUuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: chargeTariffKeys.detail(scopeKey, tariffUuid ?? ""),
    queryFn: () => accountingChargeTariffsGetTariff(tariffUuid as string),
    enabled: Boolean(scopeKey && tariffUuid),
  });
};

/**
 * Drivers this tariff covers who are not on it yet. No pagination — the
 * endpoint returns a plain array, so this is a query, not an infinite one.
 */
export const useChargeTariffCandidatesQuery = (tariffUuid: string | null, enabled = true) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: chargeTariffKeys.candidates(scopeKey, tariffUuid ?? ""),
    queryFn: () => accountingChargeTariffsListCandidates(tariffUuid as string),
    enabled: Boolean(scopeKey && tariffUuid && enabled),
  });
};

/**
 * The re-apply preview (`ReapplyPlan`) — the diff, nothing written. `GET` and
 * the write share one URL, so a cached preview can go stale the moment
 * someone else edits the tariff. `staleTime: 0` means every `enabled`
 * false→true transition (the preview section opening) is treated as stale
 * and refetches, without callers needing to call `refetch()` themselves.
 */
export const useChargeTariffReapplyPreviewQuery = (tariffUuid: string | null, enabled: boolean) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: chargeTariffKeys.reapplyPreview(scopeKey, tariffUuid ?? ""),
    queryFn: () => accountingChargeTariffsPreview(tariffUuid as string),
    enabled: Boolean(scopeKey && tariffUuid && enabled),
    staleTime: 0,
    refetchOnMount: "always",
  });
};
