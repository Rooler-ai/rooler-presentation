"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { employeeContractKeys, employeeKeys, employeePayKeys } from "@/entities/employee";
import { useScopeKey } from "@/shared/tenancy";
import {
  accountingEmployeeContractsActivateEmployeeContract,
  accountingEmployeeContractsCreateEmployeeContract,
  accountingEmployeeContractsEndEmployeeContract,
  accountingEmployeeContractsUpdateEmployeeContract,
} from "@/shared/api/generated/accounting-employee-contracts/accounting-employee-contracts";
import type {
  EmployeeContractCreate,
  EmployeeContractEnd,
  EmployeeContractUpdate,
} from "@/shared/api/generated/models";

/**
 * A contract decides who is on the pay sheet and what the Employees list shows
 * as a person's pay type, so a write drops those caches too.
 */
const useInvalidate = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: employeeContractKeys.all(scopeKey) }),
      queryClient.invalidateQueries({ queryKey: employeePayKeys.all(scopeKey) }),
      queryClient.invalidateQueries({ queryKey: employeeKeys.all(scopeKey) }),
    ]);
};

export const useCreateEmployeeContractMutation = () => {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (data: EmployeeContractCreate) =>
      accountingEmployeeContractsCreateEmployeeContract(data),
    onSuccess: () => void invalidate(),
  });
};

export const useUpdateEmployeeContractMutation = () => {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: EmployeeContractUpdate }) =>
      accountingEmployeeContractsUpdateEmployeeContract(uuid, data),
    onSuccess: () => void invalidate(),
  });
};

export const useActivateEmployeeContractMutation = () => {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (uuid: string) => accountingEmployeeContractsActivateEmployeeContract(uuid),
    onSuccess: () => void invalidate(),
  });
};

export const useEndEmployeeContractMutation = () => {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: EmployeeContractEnd }) =>
      accountingEmployeeContractsEndEmployeeContract(uuid, data),
    onSuccess: () => void invalidate(),
  });
};
