import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type {
  InspectionViolationCreate,
  InspectionViolationUpdate,
} from "@/shared/api/generated/models";

import { inspectionViolationsApi } from "../api/violations";
import { invalidateSafetyInspections } from "../api/invalidate-safety-board";
import { inspectionsKeys } from "../api/query-keys";

/**
 * After a violation write. The close-out is derived from the violations: the
 * first vehicle violation opens one (with a work order and a fleet issue), so
 * everything of the slice refetches (the violations, the close-out, every
 * truck summary), the Safety › Inspections board and tab badges
 * (`invalidateSafetyInspections`, which also covers the board's close-out),
 * and the truck overview, work orders and issues — other slices' keys, by
 * their raw `[scope, scopeKey]` prefixes (FSD forbids importing their
 * factories).
 */
function useRefreshAfterViolationWrite() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const companyKey = scopeKey ?? "none";
  return () => {
    void queryClient.invalidateQueries({ queryKey: inspectionsKeys.all(scopeKey) });
    invalidateSafetyInspections(queryClient, scopeKey);
    void queryClient.invalidateQueries({ queryKey: ["trucks", companyKey, "overview"] });
    void queryClient.invalidateQueries({ queryKey: ["work-orders", companyKey] });
    void queryClient.invalidateQueries({ queryKey: ["fleet-issues", companyKey] });
  };
}

/** Violations for an inspection — separate endpoint, not the detail response. */
export const useInspectionViolationsQuery = (inspectionUuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: inspectionsKeys.violations(scopeKey, inspectionUuid ?? ""),
    queryFn: () => inspectionViolationsApi.list(inspectionUuid as string),
    enabled: Boolean(scopeKey) && Boolean(inspectionUuid),
  });
};

export const useCreateViolationMutation = (inspectionUuid: string) => {
  const refresh = useRefreshAfterViolationWrite();

  return useMutation({
    mutationFn: (body: InspectionViolationCreate) =>
      inspectionViolationsApi.create(inspectionUuid, body),
    onSuccess: refresh,
  });
};

export const useUpdateViolationMutation = (inspectionUuid: string) => {
  const refresh = useRefreshAfterViolationWrite();

  return useMutation({
    mutationFn: ({ uuid, body }: { uuid: string; body: InspectionViolationUpdate }) =>
      inspectionViolationsApi.update(inspectionUuid, uuid, body),
    onSuccess: refresh,
  });
};

export const useDeleteViolationMutation = (inspectionUuid: string) => {
  const refresh = useRefreshAfterViolationWrite();

  return useMutation({
    mutationFn: (uuid: string) => inspectionViolationsApi.remove(inspectionUuid, uuid),
    onSuccess: refresh,
  });
};
