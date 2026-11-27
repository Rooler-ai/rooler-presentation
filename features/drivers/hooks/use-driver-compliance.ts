import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { useScopeKey } from "@/shared/tenancy";
import type { DriverComplianceCreate, DriverComplianceUpdate } from "@/shared/api/generated/models";

import {
  driverComplianceCreateNewDriverCompliance,
  driverComplianceGetComplianceByDriver,
  driverComplianceUpdateExistingDriverCompliance,
} from "@/shared/api/generated/driver-compliance/driver-compliance";
import { complianceKeys } from "../api/compliance-keys";

export function useDriverComplianceQuery(driverUuid: string | null) {
  // Other domain than the driver — a member who may read the driver need not hold it.
  const canRead = useCan(PERMISSIONS.COMPLIANCE_READ);
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: complianceKeys.driver(scopeKey, driverUuid ?? ""),
    queryFn: () => driverComplianceGetComplianceByDriver(driverUuid!),
    enabled: canRead && Boolean(scopeKey) && Boolean(driverUuid),
  });
}

export function useCreateDriverComplianceMutation(driverUuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: DriverComplianceCreate) =>
      driverComplianceCreateNewDriverCompliance(driverUuid, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: complianceKeys.driver(scopeKey, driverUuid),
      });
    },
  });
}

export function useUpdateDriverComplianceMutation(
  driverUuid: string,
  complianceUuid: string | null | undefined,
) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: DriverComplianceUpdate) => {
      if (!complianceUuid) {
        return Promise.reject(new Error("Cannot update compliance: missing complianceUuid"));
      }
      return driverComplianceUpdateExistingDriverCompliance(complianceUuid, data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: complianceKeys.driver(scopeKey, driverUuid),
      });
    },
  });
}
