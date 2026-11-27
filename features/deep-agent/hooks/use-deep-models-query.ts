import { useQuery } from "@tanstack/react-query";

import { PERMISSIONS, useCan } from "@/shared/rbac";

import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import { useDeepAgentScope } from "../model/deep-agent-scope";

/**
 * `{default, allowed}` — `allowed` is empty unless the backend sets
 * `AI_DEEP_MODEL_ALLOWLIST`; the picker then offers just the default.
 *
 * The list changes with a backend deploy, not during a session: it is fetched
 * once (the chat provider warms it, so the composer's model pill never waits)
 * and kept for the session. Keyed like the rest of the chat's caches; the
 * catalog itself does not depend on the companies.
 */
export function useDeepModelsQuery() {
  const { scopeKey, requestOptions } = useDeepAgentScope();
  const canUse = useCan(PERMISSIONS.AI_CHAT);

  return useQuery({
    queryKey: deepAgentKeys.models(scopeKey),
    queryFn: () => deepAgentApi.listModels(requestOptions),
    enabled: canUse && Boolean(scopeKey),
    staleTime: Infinity,
    gcTime: Infinity,
  });
}
