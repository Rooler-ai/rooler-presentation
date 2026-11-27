"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  fuelCardsAssign,
  fuelCardsCreate,
  fuelCardsDelete,
  fuelCardsImport,
  fuelCardsProvision,
  fuelCardsUnassign,
  fuelCardsUpdate,
} from "@/shared/api/generated/fuel-cards/fuel-cards";
import type {
  FuelCardAssignRequest,
  FuelCardCreate,
  FuelCardImportRequest,
  FuelCardProvisionRequest,
  FuelCardUnassignRequest,
  FuelCardUpdate,
} from "@/shared/api/generated/models";

import { fuelCardKeys } from "../api/query-keys";

const useInvalidateFuelCards = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: fuelCardKeys.all(scopeKey) });
};

export const useCreateFuelCardMutation = () => {
  const invalidate = useInvalidateFuelCards();
  return useMutation({
    mutationFn: (data: FuelCardCreate) => fuelCardsCreate(data),
    onSuccess: invalidate,
  });
};

/**
 * Issues a new card on the network for a driver and records it here — the only
 * mutation that also writes to the provider. Not retry-safe on the provider side,
 * so the caller must confirm before calling this, not after.
 */
export const useProvisionFuelCardMutation = () => {
  const invalidate = useInvalidateFuelCards();
  return useMutation({
    mutationFn: (data: FuelCardProvisionRequest) => fuelCardsProvision(data),
    onSuccess: invalidate,
  });
};

/**
 * Bulk-create path shared by a spreadsheet row and a confirmed `/fuel/cards/remote`
 * roster row. Idempotent on the provider's own numbers (re-submitting skips rather
 * than fails), so unlike provisioning this needs no confirm gate before calling.
 */
export const useImportFuelCardsMutation = () => {
  const invalidate = useInvalidateFuelCards();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (data: FuelCardImportRequest) => fuelCardsImport(data),
    onSuccess: (_result, variables) => {
      invalidate();
      void queryClient.invalidateQueries({
        queryKey: fuelCardKeys.remote(scopeKey, variables.network),
      });
    },
  });
};

export const useUpdateFuelCardMutation = () => {
  const invalidate = useInvalidateFuelCards();
  return useMutation({
    mutationFn: ({ cardUuid, data }: { cardUuid: string; data: FuelCardUpdate }) =>
      fuelCardsUpdate(cardUuid, data),
    onSuccess: invalidate,
  });
};

export const useDeleteFuelCardMutation = () => {
  const invalidate = useInvalidateFuelCards();
  return useMutation({
    mutationFn: (cardUuid: string) => fuelCardsDelete(cardUuid),
    onSuccess: invalidate,
  });
};

export const useAssignFuelCardMutation = () => {
  const invalidate = useInvalidateFuelCards();
  return useMutation({
    mutationFn: ({ cardUuid, data }: { cardUuid: string; data: FuelCardAssignRequest }) =>
      fuelCardsAssign(cardUuid, data),
    onSuccess: invalidate,
  });
};

export const useUnassignFuelCardMutation = () => {
  const invalidate = useInvalidateFuelCards();
  return useMutation({
    mutationFn: ({ cardUuid, data }: { cardUuid: string; data: FuelCardUnassignRequest }) =>
      fuelCardsUnassign(cardUuid, data),
    onSuccess: invalidate,
  });
};
