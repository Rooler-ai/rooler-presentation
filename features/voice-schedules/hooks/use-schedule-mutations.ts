"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { voiceBatchesBaseKeys, voiceCallsBaseKeys } from "@/entities/voice-assistant";

import { voiceSchedulesApi } from "../api/requests";
import { voiceSchedulesKeys } from "../api/query-keys";
import type { CallScheduleUpdate } from "../model/types";

function useInvalidateSchedules() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: voiceSchedulesKeys.all(scopeKey) });
  };
}

export function useUpdateScheduleMutation() {
  const invalidate = useInvalidateSchedules();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: CallScheduleUpdate }) =>
      voiceSchedulesApi.update(uuid, data),
    onSuccess: invalidate,
  });
}

export function useDeleteScheduleMutation() {
  const invalidate = useInvalidateSchedules();
  return useMutation({
    mutationFn: (uuid: string) => voiceSchedulesApi.remove(uuid),
    onSuccess: invalidate,
  });
}

/** Runs the schedule NOW — real calls go out. Refreshes batches + calls as well. */
export function useRunScheduleNowMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateSchedules();
  return useMutation({
    mutationFn: (uuid: string) => voiceSchedulesApi.runNow(uuid),
    onSuccess: () => {
      invalidate();
      // The sibling features' factories live in the entity.
      void queryClient.invalidateQueries({ queryKey: voiceBatchesBaseKeys.all(scopeKey) });
      void queryClient.invalidateQueries({ queryKey: voiceCallsBaseKeys.all(scopeKey) });
    },
  });
}
