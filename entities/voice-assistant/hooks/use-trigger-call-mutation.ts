"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { voiceAiTriggerCall } from "@/shared/api/generated/voice-ai/voice-ai";

import { voiceCallsBaseKeys } from "../api/query-keys";
import type { TriggerCallRequest } from "../model/types";

/**
 * Trigger an outbound AI call. Lives in entities/ so any feature (voice-calls
 * board, driver detail, HR candidate detail, batches) can call it without
 * cross-feature imports.
 */
export function useTriggerCallMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return useMutation({
    mutationFn: (data: TriggerCallRequest) => voiceAiTriggerCall(data),
    onSuccess: () => {
      // The shared factory `features/voice-calls` builds on: every calls list
      // (account-wide, per assistant, per batch, per owner) is under `all`.
      void queryClient.invalidateQueries({ queryKey: voiceCallsBaseKeys.all(scopeKey) });
    },
  });
}
