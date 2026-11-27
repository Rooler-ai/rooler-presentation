import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  accountingDriverContractsCreateContract,
  accountingDriverContractsDeleteContract,
  accountingDriverContractsUpdateContract,
} from "@/shared/api/generated/accounting-driver-contracts/accounting-driver-contracts";
import type { DriverContractCreate, DriverContractUpdate } from "@/shared/api/generated/models";

import { driverContractKeys } from "../api/query-keys";

export const useCreateDriverContractMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: DriverContractCreate) => accountingDriverContractsCreateContract(data),
    onSuccess: (res) => {
      queryClient.setQueryData(
        driverContractKeys.detail(scopeKey, res.driver_contract.uuid),
        res.driver_contract,
      );
      void queryClient.invalidateQueries({ queryKey: driverContractKeys.all(scopeKey) });
    },
  });
};

export const useUpdateDriverContractMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ contractUuid, data }: { contractUuid: string; data: DriverContractUpdate }) =>
      accountingDriverContractsUpdateContract(contractUuid, data),
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(
        driverContractKeys.detail(scopeKey, variables.contractUuid),
        updated,
      );
      void queryClient.invalidateQueries({ queryKey: driverContractKeys.all(scopeKey) });
    },
  });
};

export const useDeleteDriverContractMutation = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (contractUuid: string) => accountingDriverContractsDeleteContract(contractUuid),
    onSuccess: (_res, contractUuid) => {
      queryClient.removeQueries({ queryKey: driverContractKeys.detail(scopeKey, contractUuid) });
      void queryClient.invalidateQueries({ queryKey: driverContractKeys.all(scopeKey) });
    },
  });
};
