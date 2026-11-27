"use client";

import { useQuery } from "@tanstack/react-query";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

import { fetchRoadAlerts } from "../api/road-alerts";
import { roadAlertKeys } from "../api/query-keys";
import type { RoadAlertOwner } from "../model/road-alert";

/** May this member see road alerts at all (`tracking_position:read`)? Hide, never disable. */
export const useCanSeeRoadAlerts = (): boolean => useCan(PERMISSIONS.TRACKING_POSITION_READ);

/**
 * The road alert rows of one load or truck, newest first. Off without
 * `tracking_position:read` (the request is never sent) and while `owner` is
 * null. Every caller for the same record shares one cache entry;
 * `useRoadAlertsLive` keeps it current.
 */
export function useRoadAlertsQuery(
  owner: RoadAlertOwner | null,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const scopeKey = useScopeKey();
  const canSee = useCanSeeRoadAlerts();
  const type = owner?.type ?? "load";
  const uuid = owner?.uuid ?? "";

  return useQuery({
    queryKey: roadAlertKeys.byOwner(scopeKey, { type, uuid }),
    queryFn: () => fetchRoadAlerts({ type, uuid }),
    enabled: enabled && canSee && Boolean(scopeKey) && Boolean(uuid),
  });
}
