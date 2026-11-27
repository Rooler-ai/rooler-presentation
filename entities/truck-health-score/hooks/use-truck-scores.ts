"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { truckHealthScoreGetTruckHealthScore } from "@/shared/api/generated/truck-health-score/truck-health-score";
import { unitScoreGetUnitScore } from "@/shared/api/generated/unit-score/unit-score";
import { useFeature } from "@/shared/feature-access";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import type { ScoreBreakdownView } from "@/shared/ui/score-breakdown";

import { truckHealthScoreKeys, unitScoreKeys } from "../api/query-keys";
import { truckHealthView, type TruckHealthLink } from "../lib/truck-health-view";
import { unitScoreView } from "../lib/unit-score-view";

/** What a truck score part shows: nothing, its place while it loads, a failure, or the score. */
export type TruckScoreState =
  | { status: "hidden" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; view: ScoreBreakdownView };

const stateOf = (
  canRead: boolean,
  view: ScoreBreakdownView | null,
  isLoading: boolean,
  isError: boolean,
): TruckScoreState => {
  if (!canRead) return { status: "hidden" };
  if (view) return { status: "ready", view };
  if (isError) return { status: "error" };
  return isLoading ? { status: "loading" } : { status: "hidden" };
};

/** Both permissions the health route checks (`truck:read` + `truck_score:read`). */
export function useCanReadTruckHealthScore(): boolean {
  const canReadTruck = useCan(PERMISSIONS.TRUCK_READ);
  const canReadScores = useCan(PERMISSIONS.TRUCK_SCORE_READ);
  return canReadTruck && canReadScores;
}

/** `GET /trucks/{uuid}/health-score` — computed live; off without either permission. */
export function useTruckHealthScoreQuery(truckUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadTruckHealthScore();
  return useQuery({
    queryKey: truckHealthScoreKeys.detail(scopeKey, truckUuid ?? ""),
    queryFn: () => truckHealthScoreGetTruckHealthScore(truckUuid as string),
    enabled: Boolean(scopeKey) && Boolean(truckUuid) && canRead,
  });
}

/**
 * The truck's health as the breakdown draws it — its repair, work order,
 * maintenance and PTI rows linked to their pages.
 */
export function useTruckHealthScoreView(truckUuid: string | null | undefined): TruckScoreState {
  const canRead = useCanReadTruckHealthScore();
  const { data, isLoading, isError } = useTruckHealthScoreQuery(truckUuid);
  const { issuePageHref, workOrderPageHref, maintenancePageHref } = useEntityDetailUrlOpeners();
  const view = useMemo(() => {
    if (!data) return null;
    const hrefOf = (link: TruckHealthLink): string => {
      switch (link.kind) {
        case "issue":
          return issuePageHref(link.uuid);
        case "work_order":
          return workOrderPageHref(link.uuid);
        case "maintenance":
          return maintenancePageHref(link.uuid);
        case "pti":
          // App-relative: `ScopedLink` adds the organization and the selection.
          return `/fleet/pti/inspections/${encodeURIComponent(link.uuid)}`;
      }
    };
    return truckHealthView(data, hrefOf);
  }, [data, issuePageHref, workOrderPageHref, maintenancePageHref]);
  return stateOf(canRead && Boolean(truckUuid), view, isLoading, isError);
}

/**
 * Whether the unit score shows: the `unit-score` feature (on for every
 * selected company, or the route 404s) and its three read permissions.
 */
export function useCanReadUnitScore(): boolean {
  const featureOn = useFeature("unit-score") === true;
  const canReadTrucks = useCan(PERMISSIONS.TRUCK_SCORE_READ);
  const canReadDrivers = useCan(PERMISSIONS.DRIVER_SCORE_READ);
  const canReadInspections = useCan(PERMISSIONS.INSPECTION_READ);
  return featureOn && canReadTrucks && canReadDrivers && canReadInspections;
}

/** `GET /units/{truck_uuid}/score` (beta) — the stored nightly score; off without the feature. */
export function useUnitScoreQuery(truckUuid: string | null | undefined) {
  const scopeKey = useScopeKey();
  const canRead = useCanReadUnitScore();
  return useQuery({
    queryKey: unitScoreKeys.detail(scopeKey, truckUuid ?? ""),
    queryFn: () => unitScoreGetUnitScore(truckUuid as string),
    enabled: Boolean(scopeKey) && Boolean(truckUuid) && canRead,
  });
}

/** The unit score (beta) as the breakdown draws it; hidden while the feature is off. */
export function useUnitScoreView(truckUuid: string | null | undefined): TruckScoreState {
  const canRead = useCanReadUnitScore();
  const { data, isLoading, isError } = useUnitScoreQuery(truckUuid);
  const view = useMemo(() => (data ? unitScoreView(data) : null), [data]);
  return stateOf(canRead && Boolean(truckUuid), view, isLoading, isError);
}
