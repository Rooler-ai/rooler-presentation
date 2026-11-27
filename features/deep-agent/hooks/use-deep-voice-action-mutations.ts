import { useMutation } from "@tanstack/react-query";
import { deepAgentApi } from "../api/deep-agent";
import type { DeepAllowScope } from "../model/types";

/**
 * Confirm a change the voice agent proposed (`POST /ai/voice/actions/{id}/approve`),
 * optionally allowing its tools from now on (`allow`, for every tool on the card).
 */
export function useApproveDeepVoiceActionMutation() {
  return useMutation({
    mutationFn: ({ actionId, allow }: { actionId: string; allow?: DeepAllowScope }) =>
      deepAgentApi.approveVoiceAction(actionId, allow),
  });
}

/** Cancel it (`POST /ai/voice/actions/{id}/reject`). */
export function useRejectDeepVoiceActionMutation() {
  return useMutation({
    mutationFn: (actionId: string) => deepAgentApi.rejectVoiceAction(actionId),
  });
}
