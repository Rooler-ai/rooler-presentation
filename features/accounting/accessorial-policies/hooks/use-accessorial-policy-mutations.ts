"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  accountingAccessorialPoliciesCreate,
  accountingAccessorialPoliciesDelete,
  accountingAccessorialPoliciesUpdate,
} from "@/shared/api/generated/accounting-accessorial-policies/accounting-accessorial-policies";
import type {
  AccessorialPolicyCreate,
  AccessorialPolicyUpdate,
} from "@/shared/api/generated/models";

import { accessorialPolicyKeys } from "../api/query-keys";

const useInvalidateAccessorialPolicies = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () =>
    void queryClient.invalidateQueries({ queryKey: accessorialPolicyKeys.all(scopeKey) });
};

export const useCreateAccessorialPolicyMutation = () => {
  const invalidate = useInvalidateAccessorialPolicies();
  return useMutation({
    mutationFn: (data: AccessorialPolicyCreate) => accountingAccessorialPoliciesCreate(data),
    onSuccess: invalidate,
  });
};

export const useUpdateAccessorialPolicyMutation = () => {
  const invalidate = useInvalidateAccessorialPolicies();
  return useMutation({
    mutationFn: ({ policyUuid, data }: { policyUuid: string; data: AccessorialPolicyUpdate }) =>
      accountingAccessorialPoliciesUpdate(policyUuid, data),
    onSuccess: invalidate,
  });
};

export const useDeleteAccessorialPolicyMutation = () => {
  const invalidate = useInvalidateAccessorialPolicies();
  return useMutation({
    mutationFn: (policyUuid: string) => accountingAccessorialPoliciesDelete(policyUuid),
    onSuccess: invalidate,
  });
};
