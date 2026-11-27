"use client";

import { useQuery } from "@tanstack/react-query";

import {
  safetyDisciplineDriverDiscipline,
  safetyDisciplineDriverNotices,
} from "@/shared/api/generated/safety-discipline/safety-discipline";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import { safetyEventKeys } from "../api/query-keys";
import { useScopeKey } from "@/shared/tenancy";

/**
 * Warnings, then charges (handoff 10, Part 3 S1.6): the driver's ladder per
 * behavior. Keyed under `safetyEventKeys.root`, so a review or a dismissal
 * (which voids a step) refreshes it with the rest of the events area.
 */
export function useDriverDiscipline(driverUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SAFETY_EVENT_READ);
  return useQuery({
    queryKey: safetyEventKeys.driverDiscipline(scopeKey, driverUuid),
    queryFn: () => safetyDisciplineDriverDiscipline(driverUuid),
    enabled: Boolean(scopeKey) && Boolean(driverUuid) && canRead,
  });
}

/** The letters sent to the driver (warning letters for now), with read / acknowledged state. */
export function useDriverNotices(driverUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.SAFETY_EVENT_READ);
  return useQuery({
    queryKey: safetyEventKeys.driverNotices(scopeKey, driverUuid),
    queryFn: () => safetyDisciplineDriverNotices(driverUuid),
    enabled: Boolean(scopeKey) && Boolean(driverUuid) && canRead,
  });
}
