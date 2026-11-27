"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { fleetPtiScheduleApi } from "../api/requests";
import { fleetPtiKeys } from "../api/query-keys";
import type { PTIScheduleCreate, PTIScheduleUpdate } from "../model/types";

export interface PtiSchedulesQueryParams {
  isActive?: boolean;
}

export function usePtiSchedulesQuery(params: PtiSchedulesQueryParams = {}) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetPtiKeys.schedulesList(scopeKey, params),
    queryFn: () => fleetPtiScheduleApi.list({ is_active: params.isActive ?? undefined }),
    enabled: Boolean(scopeKey),
  });
}

export function usePtiScheduleDetailQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  return useQuery({
    queryKey: fleetPtiKeys.scheduleDetail(scopeKey, uuid ?? "new"),
    queryFn: () => fleetPtiScheduleApi.get(uuid as string),
    enabled: Boolean(scopeKey) && Boolean(uuid),
  });
}

function useInvalidateSchedules() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (uuid?: string) => {
    queryClient.invalidateQueries({ queryKey: fleetPtiKeys.schedules(scopeKey) });
    if (uuid) {
      queryClient.invalidateQueries({ queryKey: fleetPtiKeys.scheduleDetail(scopeKey, uuid) });
    }
  };
}

export function useCreatePtiScheduleMutation() {
  const invalidate = useInvalidateSchedules();
  return useMutation({
    mutationFn: (data: PTIScheduleCreate) => fleetPtiScheduleApi.create(data),
    onSuccess: () => invalidate(),
  });
}

export function useUpdatePtiScheduleMutation() {
  const invalidate = useInvalidateSchedules();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: PTIScheduleUpdate }) =>
      fleetPtiScheduleApi.update(uuid, data),
    onSuccess: (_r, { uuid }) => invalidate(uuid),
  });
}

export function useDeletePtiScheduleMutation() {
  const invalidate = useInvalidateSchedules();
  return useMutation({
    mutationFn: (uuid: string) => fleetPtiScheduleApi.remove(uuid),
    onSuccess: () => invalidate(),
  });
}
