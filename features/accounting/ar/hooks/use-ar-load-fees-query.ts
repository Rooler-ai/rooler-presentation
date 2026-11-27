import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import {
  accountingArFeesListFees,
  accountingArFeesGetFee,
} from "@/shared/api/generated/accounting-—-ar-fees/accounting-—-ar-fees";
import { arLoadFeesKeys } from "../api/query-keys";
import type { AccountingArFeesListFeesParams } from "@/shared/api/generated/models";

export type ArLoadFeesQueryParams = AccountingArFeesListFeesParams;

export type UseArLoadFeeQueryOptions = {
  enabled?: boolean;
};

export const useArLoadFeesQuery = (loadUuid: string | null, params: ArLoadFeesQueryParams = {}) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: arLoadFeesKeys.list(scopeKey, loadUuid ?? "", params),
    queryFn: () => accountingArFeesListFees(loadUuid!, params),
    enabled: Boolean(scopeKey) && Boolean(loadUuid),
  });
};

export const useArLoadFeeQuery = (
  loadUuid: string | null,
  feeUuid: string | null,
  opts?: UseArLoadFeeQueryOptions,
) => {
  const scopeKey = useScopeKey();
  const baseEnabled = Boolean(scopeKey) && Boolean(loadUuid) && Boolean(feeUuid);
  const enabled = opts?.enabled !== undefined ? baseEnabled && opts.enabled : baseEnabled;

  return useQuery({
    queryKey: arLoadFeesKeys.detail(scopeKey, loadUuid ?? "", feeUuid ?? ""),
    queryFn: () => accountingArFeesGetFee(loadUuid!, feeUuid!),
    enabled,
  });
};
