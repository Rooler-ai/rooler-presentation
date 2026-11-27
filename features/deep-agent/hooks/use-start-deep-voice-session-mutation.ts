import { useMutation } from "@tanstack/react-query";

import { deepAgentApi } from "../api/deep-agent";
import { useDeepAgentScope } from "../model/deep-agent-scope";
import type { DeepVoiceProvider } from "../model/types";

/**
 * `POST /ai/voice/sessions?provider=` — mint a voice call with the agent. A token is
 * good for starting one call only: fetch a new session for every call, never reuse one.
 * The call reads the chat's scope (the header), like a typed message.
 */
export function useStartDeepVoiceSessionMutation() {
  const { requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: ({
      conversationUuid,
      provider,
    }: {
      conversationUuid: string | null;
      provider: DeepVoiceProvider;
    }) => deepAgentApi.startVoiceSession(conversationUuid, provider, requestOptions),
  });
}
