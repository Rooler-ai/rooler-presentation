"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  tollDevicesAssignments,
  tollDevicesGet,
} from "@/shared/api/generated/toll-devices/toll-devices";
import type { TollDeviceAssignmentRead } from "@/shared/api/generated/models";

import { tollDeviceKeys } from "../api/query-keys";

/** Single transponder for the detail drawer; disabled until a row is selected. */
export const useTollDeviceDetailQuery = (deviceUuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery({
    queryKey: tollDeviceKeys.detail(scopeKey, deviceUuid ?? ""),
    queryFn: () => tollDevicesGet(deviceUuid as string),
    enabled: Boolean(scopeKey && deviceUuid),
  });
};

/** Which end of the mount the caller is holding. */
export type TollDeviceAssignmentScope = { by: "device" | "truck" | "driver"; uuid: string | null };

const SCOPE_FILTER_FIELD: Record<TollDeviceAssignmentScope["by"], string> = {
  device: "device.uuid",
  truck: "truck.uuid",
  driver: "driver.uuid",
};

/**
 * Mount history — which truck/driver carried the tag, and when — read from
 * either end.
 *
 * Same move as the fuel card's holder history: one filterable list
 * (`GET /tolls/devices/assignments`) answers a tag's mounts and a truck's tags
 * alike, which is why `device` rides along on every row. The envelope is a real
 * page now — `meta.total` replaces the old hand-rolled `count`.
 */
export const useTollDeviceAssignmentsQuery = (scope: TollDeviceAssignmentScope) => {
  const scopeKey = useScopeKey();

  const query = useQuery({
    queryKey: tollDeviceKeys.assignments(scopeKey, scope.by, scope.uuid ?? ""),
    queryFn: () =>
      tollDevicesAssignments({
        filters: JSON.stringify({ [SCOPE_FILTER_FIELD[scope.by]]: { $eq: scope.uuid } }),
        limit: 100,
      }),
    enabled: Boolean(scopeKey && scope.uuid),
  });

  const rows: TollDeviceAssignmentRead[] = query.data?.items ?? [];
  return { ...query, rows, total: query.data?.meta?.total ?? rows.length };
};
