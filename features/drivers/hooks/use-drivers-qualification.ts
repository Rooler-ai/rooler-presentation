"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  driversCreateDispatchNotice,
  driversDriversQualificationSummary,
} from "@/shared/api/generated/drivers/drivers";
import type { DispatchNoticeCreate } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { driversKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * `include=qualification`, the summary and the qualification cells need
 * `driver:read` + `compliance:read`; without the latter the board stays the
 * plain drivers list (asking would be a 403).
 */
export function useCanReadDriverQualification(): boolean {
  const canReadDrivers = useCan(PERMISSIONS.DRIVER_READ);
  const canReadCompliance = useCan(PERMISSIONS.COMPLIANCE_READ);
  return canReadDrivers && canReadCompliance;
}

/** "Tell dispatch" needs `driver:read` + `compliance:update`. */
export function useCanTellDispatch(): boolean {
  const canReadDrivers = useCan(PERMISSIONS.DRIVER_READ);
  const canUpdateCompliance = useCan(PERMISSIONS.COMPLIANCE_UPDATE);
  return canReadDrivers && canUpdateCompliance;
}

/** `GET /drivers/qualification-summary` — banner, cards, pill counts, "Dispatch told". */
export function useDriversQualificationSummary({ enabled = true }: { enabled?: boolean } = {}) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: driversKeys.qualificationSummary(scopeKey),
    queryFn: () => driversDriversQualificationSummary(),
    enabled: Boolean(scopeKey) && enabled,
  });
}

/**
 * `POST /drivers/dispatch-notices`. The list and the summary refetch on every
 * outcome: success flips "Dispatch told", and the 409 (already told today) /
 * 422 (`not_blocked`, `stale_reason_keys`) answers mean the summary we showed
 * is out of date. There is no realtime event for qualification yet.
 */
export function useCreateDispatchNoticeMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["drivers", "dispatch-notices", "create"],
    mutationFn: (body: DispatchNoticeCreate) => driversCreateDispatchNotice(body),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: driversKeys.qualificationSummary(scopeKey) }),
        queryClient.invalidateQueries({ queryKey: driversKeys.lists(scopeKey) }),
      ]),
  });
}
