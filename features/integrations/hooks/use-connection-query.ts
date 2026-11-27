import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type { QueryScope } from "@/shared/api/create-query-keys";

import { integrationsGetConnection, type ConnectionRead } from "../api/integrations-requests";
import { integrationsKeys } from "../api/query-keys";

const connectionQueryOptions = (scopeKey: QueryScope, uuid: string) => ({
  queryKey: integrationsKeys.connection(scopeKey, uuid),
  queryFn: (): Promise<ConnectionRead> => integrationsGetConnection(uuid),
});

/**
 * One connection, read fresh on every mount of its page — its status moves
 * under other screens too (a Telegram account stopped from the chat, a mailbox
 * gone stale). 404 when it is gone or the caller can't read it. The key sits
 * under `integrationsKeys.connections`, so every connection mutation refreshes it.
 */
export const useConnectionQuery = (uuid: string | null) => {
  const scopeKey = useScopeKey();

  return useQuery<ConnectionRead>({
    ...connectionQueryOptions(scopeKey, uuid ?? ""),
    enabled: Boolean(uuid),
    staleTime: 0,
  });
};

/**
 * Reads a connection as it is now, whatever the cache holds, and caches the
 * answer. A settings save starts from this — the row can change while its page
 * stays open (the Rooler bot writes its own settings). No retries: a failed
 * read fails the save at once, the way a failed PATCH does.
 */
export const useFetchConnection = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return (uuid: string): Promise<ConnectionRead> =>
    queryClient.fetchQuery({
      ...connectionQueryOptions(scopeKey, uuid),
      staleTime: 0,
      retry: false,
    });
};
