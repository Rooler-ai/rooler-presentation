"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  tollTransactionsAssignCompanyToll,
  tollTransactionsChargeCompanyToll,
  tollTransactionsDeleteCompanyToll,
  tollTransactionsResolveCompanyToll,
  tollTransactionsUpdateCompanyTollBillable,
} from "@/shared/api/generated/toll-transactions/toll-transactions";
import type {
  TollBillableUpdate,
  TollChargeRequest,
  TollResolveRequest,
  TransactionAssignRequest,
} from "@/shared/api/generated/models";

import { tollKeys } from "../api/query-keys";

const useInvalidateTolls = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: tollKeys.all(scopeKey) });
};

/**
 * Attribute a toll to a truck. Tolls match on plate, so this is the fix for a
 * plate the fleet doesn't carry (yet) or one shared by several trucks.
 */
export const useResolveTollMutation = () => {
  const invalidate = useInvalidateTolls();
  return useMutation({
    mutationFn: ({ tollUuid, data }: { tollUuid: string; data: TollResolveRequest }) =>
      tollTransactionsResolveCompanyToll(tollUuid, data),
    onSuccess: invalidate,
  });
};

/**
 * Void a toll (soft-delete): the row drops out of the list and the import's
 * company GL expense is restated, and a re-import of the same statement will not
 * resurrect it. The backend refuses with a 409 while the toll is still charged
 * to a driver — its charge line has to be removed first.
 */
export const useDeleteTollMutation = () => {
  const invalidate = useInvalidateTolls();
  return useMutation({
    mutationFn: (tollUuid: string) => tollTransactionsDeleteCompanyToll(tollUuid),
    onSuccess: invalidate,
  });
};

/** Per-row override on who bears the cost; `override: null` follows the contract. */
export const useTollBillableMutation = () => {
  const invalidate = useInvalidateTolls();
  return useMutation({
    mutationFn: ({ tollUuid, data }: { tollUuid: string; data: TollBillableUpdate }) =>
      tollTransactionsUpdateCompanyTollBillable(tollUuid, data),
    onSuccess: invalidate,
  });
};

/**
 * Accrue the toll onto a driver's balance; payroll sweeps it into their next
 * settlement. `driver_uuid` may be omitted when the toll already resolved to one.
 */
export const useChargeTollMutation = () => {
  const invalidate = useInvalidateTolls();
  return useMutation({
    mutationFn: ({ tollUuid, data }: { tollUuid: string; data: TollChargeRequest }) =>
      tollTransactionsChargeCompanyToll(tollUuid, data),
    onSuccess: invalidate,
  });
};

/**
 * File an unassigned (or mis-filed, uncharged) toll under a company —
 * directly or through the unit it names. The row leaves the Unassigned view;
 * under a selection that excludes the new company it leaves the list.
 */
export const useAssignTollMutation = () => {
  const invalidate = useInvalidateTolls();
  return useMutation({
    mutationFn: ({ tollUuid, data }: { tollUuid: string; data: TransactionAssignRequest }) =>
      tollTransactionsAssignCompanyToll(tollUuid, data),
    onSuccess: invalidate,
  });
};
