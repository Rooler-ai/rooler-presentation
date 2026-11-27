import { useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { deepAgentApi } from "../api/deep-agent";
import { deepAgentKeys } from "../api/query-keys";
import type { DeepVoiceListProvider } from "../model/types";

/** Well inside the preview links' one hour, so a cached list never plays a dead link. */
const PREVIEW_LINKS_FRESH_MS = 10 * 60_000;

/** The voices a person can pick for one call path — read when the picker opens. */
export function useDeepVoicesQuery(provider: DeepVoiceListProvider, enabled: boolean) {
  const scopeKey = useScopeKey();
  const canUse = useCan(PERMISSIONS.AI_CHAT);

  return useQuery({
    queryKey: deepAgentKeys.voices(scopeKey, provider),
    queryFn: () => deepAgentApi.listVoices(provider),
    select: (page) => page.items ?? [],
    staleTime: PREVIEW_LINKS_FRESH_MS,
    gcTime: PREVIEW_LINKS_FRESH_MS,
    enabled: enabled && canUse,
  });
}
