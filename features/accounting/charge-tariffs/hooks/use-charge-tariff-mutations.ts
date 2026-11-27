"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey, type ScopeKey } from "@/shared/tenancy";
import {
  accountingChargeTariffsCreateTariff,
  accountingChargeTariffsDeleteTariff,
  accountingChargeTariffsEnroll,
  accountingChargeTariffsReapply,
  accountingChargeTariffsUpdateTariff,
} from "@/shared/api/generated/accounting-charge-tariffs/accounting-charge-tariffs";
import type {
  ChargeTariffCreate,
  ChargeTariffUpdate,
  ChargeTariffEnroll,
} from "@/shared/api/generated/models";

import { chargeTariffKeys } from "../api/query-keys";

/**
 * Recurring-charges' own query-key prefix, duplicated as a literal rather
 * than imported — `features/charge-tariffs → features/recurring-charges` is
 * forbidden by the FSD `captured` rule, same as `hr-pipeline`'s cross-
 * invalidation of `hr-candidates` and `live-board`'s of `drivers`/`loads`.
 * Enroll/re-apply write real `RecurringCharge` rows, so that feature's list
 * needs to know, even though it can't be imported.
 */
const recurringChargesQueryKeyPrefix = (scopeKey: ScopeKey) =>
  ["accounting", "recurring-charges", scopeKey] as const;

const useInvalidateChargeTariffs = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: chargeTariffKeys.all(scopeKey) });
};

export const useCreateChargeTariffMutation = () => {
  const invalidate = useInvalidateChargeTariffs();
  return useMutation({
    mutationFn: (data: ChargeTariffCreate) => accountingChargeTariffsCreateTariff(data),
    onSuccess: invalidate,
  });
};

export const useUpdateChargeTariffMutation = () => {
  const invalidate = useInvalidateChargeTariffs();
  return useMutation({
    mutationFn: ({ tariffUuid, data }: { tariffUuid: string; data: ChargeTariffUpdate }) =>
      accountingChargeTariffsUpdateTariff(tariffUuid, data),
    onSuccess: invalidate,
  });
};

export const useDeleteChargeTariffMutation = () => {
  const invalidate = useInvalidateChargeTariffs();
  return useMutation({
    mutationFn: (tariffUuid: string) => accountingChargeTariffsDeleteTariff(tariffUuid),
    onSuccess: invalidate,
  });
};

/**
 * Writes one `RecurringCharge` per named driver. Invalidates both this
 * tariff (its `enrollment_count` moved) and recurring-charges (new rows
 * exist there now, even though the FE can't yet trace them back to this
 * tariff — see the feature's `index.ts` note).
 */
export const useEnrollChargeTariffMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ tariffUuid, data }: { tariffUuid: string; data: ChargeTariffEnroll }) =>
      accountingChargeTariffsEnroll(tariffUuid, data),
    onSuccess: (_result, { tariffUuid }) => {
      void queryClient.invalidateQueries({ queryKey: chargeTariffKeys.all(scopeKey) });
      void queryClient.invalidateQueries({
        queryKey: chargeTariffKeys.candidates(scopeKey, tariffUuid),
      });
      void queryClient.invalidateQueries({ queryKey: recurringChargesQueryKeyPrefix(scopeKey) });
    },
  });
};

/** The deliberate write after a re-apply preview. */
export const useReapplyChargeTariffMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (tariffUuid: string) => accountingChargeTariffsReapply(tariffUuid),
    onSuccess: (_result, tariffUuid) => {
      void queryClient.invalidateQueries({ queryKey: chargeTariffKeys.all(scopeKey) });
      void queryClient.invalidateQueries({
        queryKey: chargeTariffKeys.reapplyPreview(scopeKey, tariffUuid),
      });
      void queryClient.invalidateQueries({ queryKey: recurringChargesQueryKeyPrefix(scopeKey) });
    },
  });
};
