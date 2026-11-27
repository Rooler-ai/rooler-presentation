"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  accountingOwnerContractsCreate,
  accountingOwnerContractsDelete,
  accountingOwnerContractsPatch,
} from "@/shared/api/generated/accounting-owner-contracts/accounting-owner-contracts";
import type { OwnerContractCreate, OwnerContractUpdate } from "@/shared/api/generated/models";

import { ownerContractKeys } from "../api/query-keys";

/** Every write invalidates the whole owner-contracts cache — lists are small. */
const useInvalidate = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => queryClient.invalidateQueries({ queryKey: ownerContractKeys.all(scopeKey) });
};

export const useCreateOwnerContractMutation = () => {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (data: OwnerContractCreate) => accountingOwnerContractsCreate(data),
    onSuccess: () => void invalidate(),
  });
};

export const useUpdateOwnerContractMutation = () => {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: OwnerContractUpdate }) =>
      accountingOwnerContractsPatch(uuid, data),
    onSuccess: () => void invalidate(),
  });
};

export const useDeleteOwnerContractMutation = () => {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (uuid: string) => accountingOwnerContractsDelete(uuid),
    onSuccess: () => void invalidate(),
  });
};
