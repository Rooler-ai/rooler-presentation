"use client";

import { useQuery } from "@tanstack/react-query";

import { accountingEmployeeContractsEmployeeCommissionBases } from "@/shared/api/generated/accounting-employee-contracts/accounting-employee-contracts";
import { useScopeKey } from "@/shared/tenancy";

import { employeeContractKeys } from "../api/query-keys";

/**
 * What a commission can be counted from (`GET …/employee-contracts/commission-bases`):
 * the choices of the contract form, and the words every screen uses for a
 * basis and its unit. The list is the backend's vocabulary and does not change
 * while the app is open. It needs `employee_contracts:read`: every screen that
 * asks is itself behind that permission; pass `enabled: false` from one that
 * is not, and it gets `undefined` and the generic wording.
 */
export const useCommissionBasesQuery = (options: { enabled?: boolean } = {}) => {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: employeeContractKeys.sub(scopeKey, "commission-bases"),
    queryFn: () => accountingEmployeeContractsEmployeeCommissionBases(),
    enabled: Boolean(scopeKey) && (options.enabled ?? true),
    staleTime: Infinity,
  });
};
