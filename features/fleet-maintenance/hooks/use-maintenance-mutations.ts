"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { maintenanceAnalyticsKeys, serviceHistoryKeys } from "@/shared/api/vehicle-service-keys";

import { fleetMaintenanceApi } from "../api/requests";
import { fleetMaintenanceKeys } from "../api/query-keys";
import type {
  MaintenanceBulkCreate,
  MaintenanceCreate,
  MaintenanceRead,
  MaintenanceRecordCreate,
  MaintenanceUpdate,
} from "../model/types";

/** Relational fields carry server-resolved refs — skip optimistic for those. */
const RELATIONAL_KEYS = new Set([
  "truck_uuid",
  "trailer_uuid",
  "assignee_uuid",
  "procedure_uuid",
  "procedure_category_uuid",
  "department_uuid",
]);

function useInvalidate() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (uuid?: string) => {
    queryClient.invalidateQueries({ queryKey: fleetMaintenanceKeys.all(scopeKey) });
    if (uuid) {
      queryClient.invalidateQueries({ queryKey: fleetMaintenanceKeys.detail(scopeKey, uuid) });
    }
  };
}

export function useCreateMaintenanceMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (data: MaintenanceCreate) => fleetMaintenanceApi.create(data),
    onSuccess: () => invalidate(),
  });
}

/** The New Maintenance form: one item per picked vehicle, in one request. */
export function useBulkCreateMaintenanceMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (data: MaintenanceBulkCreate) => fleetMaintenanceApi.bulkCreate(data),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateMaintenanceMutation() {
  const invalidate = useInvalidate();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: MaintenanceUpdate }) =>
      fleetMaintenanceApi.update(uuid, data),
    // Optimistically reflect scalar edits (dates/numbers/toggles) in the detail
    // cache; relational refs need the server response, so leave those to refetch.
    onMutate: async ({ uuid, data }) => {
      if (Object.keys(data).some((k) => RELATIONAL_KEYS.has(k))) return undefined;
      const key = fleetMaintenanceKeys.detail(scopeKey, uuid);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<MaintenanceRead>(key);
      if (previous) {
        queryClient.setQueryData<MaintenanceRead>(key, { ...previous, ...data } as MaintenanceRead);
      }
      return { key, previous };
    },
    onError: (_err, _vars, context) => {
      const ctx = context as { key: readonly unknown[]; previous?: MaintenanceRead } | undefined;
      if (ctx?.previous) queryClient.setQueryData(ctx.key, ctx.previous);
    },
    onSettled: (_r, _e, { uuid }) => invalidate(uuid),
  });
}

export function useDeleteMaintenanceMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (uuid: string) => fleetMaintenanceApi.remove(uuid),
    onSuccess: () => invalidate(),
  });
}

export function useArchiveMaintenanceMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ uuid, archived }: { uuid: string; archived: boolean }) =>
      archived ? fleetMaintenanceApi.archive(uuid) : fleetMaintenanceApi.unarchive(uuid),
    onSuccess: (_r, { uuid }) => invalidate(uuid),
  });
}

/** Mark serviced — logs a maintenance record and advances the next due. */
export function useCompleteMaintenanceMutation() {
  const invalidate = useInvalidate();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: MaintenanceRecordCreate }) =>
      fleetMaintenanceApi.complete(uuid, data),
    onSuccess: (_r, { uuid }) => {
      invalidate(uuid);
      queryClient.invalidateQueries({ queryKey: fleetMaintenanceKeys.records(scopeKey, uuid) });
      // A completion lands on the Daily miles chart and (record-only ones) on
      // the Service & repair history rail — refresh both derived views.
      queryClient.invalidateQueries({ queryKey: maintenanceAnalyticsKeys.all(scopeKey) });
      queryClient.invalidateQueries({ queryKey: serviceHistoryKeys.all(scopeKey) });
    },
  });
}
