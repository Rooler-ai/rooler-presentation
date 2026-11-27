"use client";

import { useCallback, useMemo } from "react";

import {
  countActiveCritical,
  groupRoadAlerts,
  isRoadAlertActive,
  sortRoadAlertHazards,
  type RoadAlertEndedPredicate,
  type RoadAlertHazard,
} from "../model/hazard";
import type { RoadAlertOwner } from "../model/road-alert";
import { useNow } from "./use-now";
import { useRoadAlertsQuery } from "./use-road-alerts-query";

/**
 * A record's road alerts as hazards — one per `warning_key` per trip, at its
 * current stage — in display order: critical and still ahead first, then the
 * other active ones, then the past; newest first. The list, the map pins and
 * the tab's badge all read this (one request between them).
 *
 * Call it ONCE per page for a record and hand the result down: each call owns
 * a clock and a grouping, and two of them disagree for up to a minute about
 * what is still ahead.
 *
 * `isEnded` — MEMOISE it — is the page's knowledge that a hazard's drive is
 * over (its trip or load finished): such a hazard is not "ahead" whatever its
 * last row says. `isActive` is the one predicate the order, the badge count,
 * the rows, the summary and the pins must all use; `now` is the clock it and
 * the order were computed with (relative times are read against it).
 */
export function useRoadAlertHazards(
  owner: RoadAlertOwner | null,
  { enabled, isEnded }: { enabled?: boolean; isEnded?: RoadAlertEndedPredicate } = {},
) {
  const query = useRoadAlertsQuery(owner, { enabled });
  const now = useNow();
  const rows = query.data;

  const grouped = useMemo(() => groupRoadAlerts(rows ?? []), [rows]);
  const hazards = useMemo(
    () => sortRoadAlertHazards(grouped, now, isEnded),
    [grouped, now, isEnded],
  );
  const activeCriticalCount = useMemo(
    () => countActiveCritical(grouped, now, isEnded),
    [grouped, now, isEnded],
  );
  const isActive = useCallback(
    (hazard: RoadAlertHazard) => isRoadAlertActive(hazard, now, isEnded),
    [now, isEnded],
  );

  return {
    hazards,
    activeCriticalCount,
    isActive,
    now,
    /** First load, with nothing to show yet. Stays false while the query is off. */
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
