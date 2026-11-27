"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";

import { voiceAssistantsApi } from "../api/requests";
import { voiceAssistantsKeys } from "../api/query-keys";
import type { VoiceAssistantCreate, VoiceAssistantUpdate } from "../model/types";

function useInvalidate() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return (uuid?: string) => {
    queryClient.invalidateQueries({ queryKey: voiceAssistantsKeys.list(scopeKey) });
    // The detail key is a prefix of the settings key, so both refetch.
    if (uuid) {
      queryClient.invalidateQueries({ queryKey: voiceAssistantsKeys.detail(scopeKey, uuid) });
    }
  };
}

export function useCreateAssistantMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (data: VoiceAssistantCreate) => voiceAssistantsApi.create(data),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateAssistantMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: VoiceAssistantUpdate }) =>
      voiceAssistantsApi.update(uuid, data),
    // The PATCH echoes the raw stored config, not the read shapes — so the
    // detail + settings refetch; the draft seeds itself from the echo first
    // and keeps nothing dirty, so the refetch can't wipe anything.
    onSuccess: (_updated, { uuid }) => invalidate(uuid),
  });
}

export function useDeleteAssistantMutation() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (uuid: string) => voiceAssistantsApi.remove(uuid),
    onSuccess: () => invalidate(),
  });
}
