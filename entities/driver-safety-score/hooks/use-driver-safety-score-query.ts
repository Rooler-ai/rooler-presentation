"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { driverSafetyScoreGetDriverSafetyScore } from "@/shared/api/generated/driver-safety-score/driver-safety-score";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { driverSafetyScoreKeys } from "../api/query-keys";
import { driverSafetyScoreView } from "../lib/safety-score-view";
import type { ScoreView } from "../model/score-view";
import { useScopeKey } from "@/shared/tenancy";

/** Both permissions the endpoint checks (`driver:read` and `inspection:read`). */
export function useCanReadDriverSafetyScore(): boolean {
  const canReadDriver = useCan(PERMISSIONS.DRIVER_READ);
  const canReadInspections = useCan(PERMISSIONS.INSPECTION_READ);
  return canReadDriver && canReadInspections;
}

/**
 * `GET /drivers/{uuid}/safety-score` (`DriverSafetyScoreRead`) — computed live
 * on every call. Off while there is no driver or the viewer lacks either
 * permission, so they get no pill rather than a 403.
 */
export function useDriverSafetyScoreQuery(driverUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadDriverSafetyScore();

  return useQuery({
    queryKey: driverSafetyScoreKeys.detail(scopeKey, driverUuid ?? ""),
    queryFn: () => driverSafetyScoreGetDriverSafetyScore(driverUuid as string),
    enabled: Boolean(scopeKey) && Boolean(driverUuid) && canRead,
  });
}

/**
 * The driver's safety score as the pill draws it (`view`: a `ScoreView`, or
 * null while there is nothing to show — loading, no permission, an error),
 * and whether it is still on its way (`isLoading`, false without permission),
 * so the header can hold the pill's place. A driver with no source yet gets
 * the view with `score: null` — "No score yet".
 */
export function useDriverSafetyScoreView(driverUuid: string | null | undefined): {
  view: ScoreView | null;
  isLoading: boolean;
} {
  const { data, isLoading } = useDriverSafetyScoreQuery(driverUuid);
  const view = useMemo(() => (data ? driverSafetyScoreView(data) : null), [data]);
  return { view, isLoading };
}
