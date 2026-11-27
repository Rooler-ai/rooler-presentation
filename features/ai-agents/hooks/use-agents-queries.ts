import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { aiAgentsApi } from "../api/ai-agents";
import { aiAgentsKeys } from "../api/query-keys";

/** The setup form's options — the same for a session, so read once. */
export function useAgentOptionsQuery() {
  const scopeKey = useScopeKey();
  const canUse = useCan(PERMISSIONS.AI_CHAT);
  return useQuery({
    queryKey: aiAgentsKeys.options(scopeKey),
    queryFn: () => aiAgentsApi.options(),
    staleTime: 5 * 60_000,
    enabled: canUse && Boolean(scopeKey),
  });
}

/** The template library (chat + voice); a seeded catalogue that rarely changes. */
export function useAgentTemplatesQuery(kind?: "chat" | "voice") {
  const scopeKey = useScopeKey();
  const canUse = useCan(PERMISSIONS.AI_CHAT);
  return useQuery({
    queryKey: aiAgentsKeys.templates(scopeKey, kind),
    queryFn: () => aiAgentsApi.listTemplates(kind ? { kind } : {}),
    staleTime: 10 * 60_000,
    enabled: canUse && Boolean(scopeKey),
  });
}

/** The person's own agents + the company's shared ones, searched by name / description. */
export function useAgentsQuery(search = "") {
  const scopeKey = useScopeKey();
  const canUse = useCan(PERMISSIONS.AI_CHAT);
  const term = search.trim();
  return useQuery({
    queryKey: aiAgentsKeys.list(scopeKey, { search: term }),
    queryFn: () => aiAgentsApi.list({ search: term || undefined, limit: 100 }),
    placeholderData: keepPreviousData,
    enabled: canUse && Boolean(scopeKey),
  });
}

export function useAgentQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  const canUse = useCan(PERMISSIONS.AI_CHAT);
  return useQuery({
    queryKey: aiAgentsKeys.detail(scopeKey, uuid ?? ""),
    queryFn: () => aiAgentsApi.get(uuid as string),
    enabled: canUse && Boolean(scopeKey) && Boolean(uuid),
  });
}

/** What the agent remembers about the signed-in person. */
export function useAgentMemoriesQuery(uuid: string | null) {
  const scopeKey = useScopeKey();
  const canUse = useCan(PERMISSIONS.AI_CHAT);
  return useQuery({
    queryKey: aiAgentsKeys.memories(scopeKey, uuid ?? ""),
    queryFn: () => aiAgentsApi.listMemories(uuid as string),
    enabled: canUse && Boolean(scopeKey) && Boolean(uuid),
  });
}
