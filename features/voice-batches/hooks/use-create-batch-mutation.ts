"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { voiceCallsBaseKeys } from "@/entities/voice-assistant";

import { voiceBatchesApi } from "../api/requests";
import { voiceBatchesKeys } from "../api/query-keys";
import type { BatchCallRequest } from "../model/types";

export function useCreateBatchMutation() {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: BatchCallRequest) => voiceBatchesApi.create(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: voiceBatchesKeys.all(scopeKey) });
      // The calls factory lives in the entity, so a sibling feature reaches it.
      void queryClient.invalidateQueries({ queryKey: voiceCallsBaseKeys.all(scopeKey) });
    },
  });
}
