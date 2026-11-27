"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetMaintenanceApi } from "../api/requests";
import { fleetMaintenanceKeys } from "../api/query-keys";
import type { MaintenanceTaskCreate, MaintenanceTaskUpdate } from "../model/types";

function useInvalidate(uuid: string) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => {
    queryClient.invalidateQueries({ queryKey: fleetMaintenanceKeys.detail(scopeKey, uuid) });
    queryClient.invalidateQueries({ queryKey: fleetMaintenanceKeys.all(scopeKey) });
  };
}

export function useCreateMaintenanceTaskMutation(uuid: string) {
  const invalidate = useInvalidate(uuid);
  return useMutation({
    mutationFn: (data: MaintenanceTaskCreate) => fleetMaintenanceApi.createTask(uuid, data),
    onSuccess: invalidate,
  });
}

export function useUpdateMaintenanceTaskMutation(uuid: string) {
  const invalidate = useInvalidate(uuid);
  return useMutation({
    mutationFn: ({ taskUuid, data }: { taskUuid: string; data: MaintenanceTaskUpdate }) =>
      fleetMaintenanceApi.updateTask(uuid, taskUuid, data),
    onSuccess: invalidate,
  });
}

export function useDeleteMaintenanceTaskMutation(uuid: string) {
  const invalidate = useInvalidate(uuid);
  return useMutation({
    mutationFn: (taskUuid: string) => fleetMaintenanceApi.removeTask(uuid, taskUuid),
    onSuccess: invalidate,
  });
}
