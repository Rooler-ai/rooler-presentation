import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import {
  driversCreateNewDriver,
  driversUpdateExistingDriver,
  driversPairTwoDrivers,
  driversUnpairDriverFromTeam,
} from "@/shared/api/generated/drivers/drivers";
import { showComplianceWarnings } from "@/shared/ui";
import { driversKeys } from "../api/query-keys";
import type {
  DriverCreate,
  DriverUpdate,
  DriverPairRequest,
  DriverUnpairRequest,
} from "@/shared/api/generated/models";

export function useCreateDriverMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: DriverCreate) => driversCreateNewDriver(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: driversKeys.all(scopeKey) });
    },
  });
}

export function useUpdateDriverMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: DriverUpdate }) =>
      driversUpdateExistingDriver(uuid, data),
    onSuccess: (updatedDriver, variables) => {
      queryClient.setQueryData(driversKeys.detail(scopeKey, variables.uuid), updatedDriver);
      void queryClient.invalidateQueries({ queryKey: driversKeys.all(scopeKey) });
    },
  });
}
export function usePairDriversMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: DriverPairRequest) => driversPairTwoDrivers(data),
    onSuccess: (result) => {
      showComplianceWarnings(result);
      if (result.primary_driver && result.secondary_driver) {
        queryClient.setQueryData(
          driversKeys.detail(scopeKey, result.primary_driver.uuid),
          result.primary_driver,
        );
        queryClient.setQueryData(
          driversKeys.detail(scopeKey, result.secondary_driver.uuid),
          result.secondary_driver,
        );
      }
      void queryClient.invalidateQueries({ queryKey: driversKeys.all(scopeKey) });
    },
  });
}

export function useUnpairDriverMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: DriverUnpairRequest) => driversUnpairDriverFromTeam(data),
    onSuccess: (result) => {
      if (result.driver) {
        queryClient.setQueryData(driversKeys.detail(scopeKey, result.driver.uuid), result.driver);
      }
      void queryClient.invalidateQueries({ queryKey: driversKeys.all(scopeKey) });
    },
  });
}
