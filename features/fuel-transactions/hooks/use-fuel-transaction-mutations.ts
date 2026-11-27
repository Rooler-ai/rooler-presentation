"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  fuelTransactionsAssign,
  fuelTransactionsBillable,
  fuelTransactionsCharge,
  fuelTransactionsCreate,
  fuelTransactionsDelete,
  fuelTransactionsResolve,
} from "@/shared/api/generated/fuel-transactions/fuel-transactions";
import type {
  FuelBillableUpdate,
  FuelChargeRequest,
  FuelResolveRequest,
  FuelTransactionCreate,
  TransactionAssignRequest,
} from "@/shared/api/generated/models";

import { fuelTransactionKeys } from "../api/query-keys";

const useInvalidateFuelTransactions = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: fuelTransactionKeys.all(scopeKey) });
};

export const useCreateFuelTransactionMutation = () => {
  const invalidate = useInvalidateFuelTransactions();
  return useMutation({
    mutationFn: (data: FuelTransactionCreate) => fuelTransactionsCreate(data),
    onSuccess: invalidate,
  });
};

/**
 * Void a purchase (soft-delete): the row drops out of the list and the import's
 * company GL expense is restated, and a re-import of the same statement will not
 * resurrect it. The backend refuses with a 409 while the purchase is still
 * charged to a driver — its charge line has to be removed first.
 */
export const useDeleteFuelTransactionMutation = () => {
  const invalidate = useInvalidateFuelTransactions();
  return useMutation({
    mutationFn: (txnUuid: string) => fuelTransactionsDelete(txnUuid),
    onSuccess: invalidate,
  });
};

/** Manually attribute an unmatched purchase to a driver. */
export const useResolveFuelTransactionMutation = () => {
  const invalidate = useInvalidateFuelTransactions();
  return useMutation({
    mutationFn: ({ txnUuid, data }: { txnUuid: string; data: FuelResolveRequest }) =>
      fuelTransactionsResolve(txnUuid, data),
    onSuccess: invalidate,
  });
};

/** Per-row override on who bears the cost; `override: null` follows the contract. */
export const useFuelTransactionBillableMutation = () => {
  const invalidate = useInvalidateFuelTransactions();
  return useMutation({
    mutationFn: ({ txnUuid, data }: { txnUuid: string; data: FuelBillableUpdate }) =>
      fuelTransactionsBillable(txnUuid, data),
    onSuccess: invalidate,
  });
};

/** Accrue `net_amount` onto the driver's open fuel balance; payroll sweeps it. */
export const useChargeFuelTransactionMutation = () => {
  const invalidate = useInvalidateFuelTransactions();
  return useMutation({
    mutationFn: ({ txnUuid, data }: { txnUuid: string; data: FuelChargeRequest }) =>
      fuelTransactionsCharge(txnUuid, data),
    onSuccess: invalidate,
  });
};

/**
 * File an unassigned (or mis-filed, uncharged) purchase under a company —
 * directly or through the unit it names. The row leaves the Unassigned view;
 * under a selection that excludes the new company it leaves the list.
 */
export const useAssignFuelTransactionMutation = () => {
  const invalidate = useInvalidateFuelTransactions();
  return useMutation({
    mutationFn: ({ txnUuid, data }: { txnUuid: string; data: TransactionAssignRequest }) =>
      fuelTransactionsAssign(txnUuid, data),
    onSuccess: invalidate,
  });
};
