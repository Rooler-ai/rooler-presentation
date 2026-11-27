import {
  useMutation,
  useQueryClient,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";

import { accountingSyncKeys } from "@/entities/accounting-sync";
import { emailGrantKeys } from "@/entities/email";
import type { QueryScope } from "@/shared/api/create-query-keys";
import { useScopeKey, useSingleCompanyId, withCompanyUuid } from "@/shared/tenancy";
import type { TelegramSessionListResponse } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";

import { integrationsKeys } from "../api/query-keys";
import {
  type ConnectSessionRequest,
  type ConnectSessionResponse,
  type ConnectionRead,
  type ConnectionUpdate,
  type InHouseConnectionCreate,
  integrationsCreateConnectSession,
  integrationsCreateInHouseConnection,
  integrationsDeleteConnection,
  integrationsReconnectConnection,
  integrationsTestConnection,
  integrationsUpdateConnection,
} from "../api/integrations-requests";
import type { OwnerScope } from "../model/types";

/**
 * Every mutation invalidates the connections list — and the provider details,
 * which carry their own copy of it — to pick up the new/changed row; and the
 * accounting sync's targets, which are the accounting connections read from
 * the other end (who is offered "Sync", and in which mode). Scope is
 * a query param on POST endpoints, always sent (`organization` is the
 * backend's default) — the server enforces `integration:create` for the
 * organization and company scopes alike.
 *
 * A COMPANY connection belongs to one company: under several selected
 * companies the body must say which (`company_uuid`, else 422), under one the
 * backend defaults to it. `companyUuid` on the two create variables is the
 * form's / hint's pick; `withCompanyUuid` applies the send-under-several rule
 * and the field is never sent for an organization or personal connection, where the backend
 * ignores it anyway.
 */
interface CreateVars<TPayload> {
  scope: OwnerScope;
  payload: TPayload;
  /** The company a company-scope connect is for; `null` / absent = the one selected company. */
  companyUuid?: string | null;
}

const useCompanyScopedBody = () => {
  const single = useSingleCompanyId();
  return <TPayload extends object>({ scope, payload, companyUuid }: CreateVars<TPayload>) =>
    scope === "company" ? withCompanyUuid(payload, companyUuid, single) : payload;
};

export const useInvalidateConnections = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: integrationsKeys.connections(scopeKey) }),
      queryClient.invalidateQueries({ queryKey: integrationsKeys.providerDetails(scopeKey) }),
      queryClient.invalidateQueries({ queryKey: accountingSyncKeys.targets(scopeKey) }),
    ]);
};

export const useCreateInHouseConnectionMutation = () => {
  const invalidate = useInvalidateConnections();
  const bodyOf = useCompanyScopedBody();
  return useMutation({
    mutationFn: (vars: CreateVars<InHouseConnectionCreate>) =>
      integrationsCreateInHouseConnection(bodyOf(vars), { scope: vars.scope }),
    onSuccess: invalidate,
  });
};

export const useCreateConnectSessionMutation = () => {
  const bodyOf = useCompanyScopedBody();
  return useMutation({
    mutationFn: (vars: CreateVars<ConnectSessionRequest>): Promise<ConnectSessionResponse> =>
      integrationsCreateConnectSession(bodyOf(vars), { scope: vars.scope }),
  });
};

export const useUpdateConnectionMutation = () => {
  const invalidate = useInvalidateConnections();
  return useMutation({
    mutationFn: ({ uuid, payload }: { uuid: string; payload: ConnectionUpdate }) =>
      integrationsUpdateConnection(uuid, payload),
    onSuccess: invalidate,
  });
};

interface ConnectionTarget {
  uuid: string;
  providerKey: string;
}

// `telegramKeys` lives in features/telegram, which this feature cannot import:
// `root` and `sessions(scopeKey)` are repeated here, shape for shape.
const TELEGRAM_ROOT_KEY = ["telegram"] as const;
const telegramSessionsKey = (scopeKey: QueryScope) =>
  [...TELEGRAM_ROOT_KEY, scopeKey ?? "none", "sessions"] as const;
// The root of `telegramBotKeys` (features/telegram-bot), for the same reason.
const TELEGRAM_BOT_ROOT_KEY = ["telegram-bot"] as const;

const isMailbox = (providerKey: string) =>
  providerKey === "nylas-google" || providerKey === "nylas-microsoft";

/**
 * Re-run every cached query under `queryKey`. `invalidateQueries` is not
 * enough here: most readers of the grant and session lists observe with
 * `enabled: false`, and TanStack skips a query whose observers are all
 * disabled — the lists would stay stale until some fetching screen mounts.
 */
const refetchCached = (queryClient: QueryClient, queryKey: QueryKey) =>
  Promise.all(
    queryClient
      .getQueryCache()
      .findAll({ queryKey })
      .map((query) => query.fetch().catch(logger.captureException)),
  );

/**
 * Mailboxes and Telegram accounts are ordinary connection rows (same uuid as
 * the grant / session), but their own screens read them from their own
 * caches — so a change made here has to reach those too. A removed row is
 * dropped from them first, so nothing keeps using it while the refetch runs.
 * The Rooler bot's link is read through `GET /telegram-bot/me` (linked,
 * status), so a removed or tested link re-reads that.
 */
const useRefreshModuleCaches = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return ({ uuid, providerKey }: ConnectionTarget, removed: boolean) => {
    if (providerKey === "telegram-bot") {
      void queryClient
        .invalidateQueries({ queryKey: TELEGRAM_BOT_ROOT_KEY })
        .catch(logger.captureException);
    }
    if (providerKey === "telegram") {
      if (removed) {
        queryClient.setQueryData<TelegramSessionListResponse>(
          telegramSessionsKey(scopeKey),
          (previous) =>
            previous
              ? {
                  ...previous,
                  sessions: previous.sessions.filter((session) => session.uuid !== uuid),
                  total: Math.max(0, previous.total - 1),
                }
              : previous,
        );
        // The account's dialogs and messages go with it — every scope's.
        void queryClient.invalidateQueries({ queryKey: TELEGRAM_ROOT_KEY });
      }
      void refetchCached(queryClient, telegramSessionsKey(scopeKey));
    }
    if (isMailbox(providerKey)) {
      if (removed) {
        queryClient.setQueriesData<{ uuid: string }[]>(
          { queryKey: emailGrantKeys.root },
          (previous) => previous?.filter((grant) => grant.uuid !== uuid),
        );
      }
      void refetchCached(queryClient, emailGrantKeys.root);
    }
  };
};

/** Every row — Samsara, a mailbox, a Telegram account — deletes the same way. */
export const useDeleteConnectionMutation = () => {
  const invalidate = useInvalidateConnections();
  const refreshModule = useRefreshModuleCaches();
  return useMutation({
    mutationFn: ({ uuid }: ConnectionTarget) => integrationsDeleteConnection(uuid),
    onSuccess: (_data, target) => {
      refreshModule(target, true);
      void invalidate().catch(logger.captureException);
    },
  });
};

/** The test persists its result on the row, so a failing mailbox turns `error` everywhere. */
export const useTestConnectionMutation = () => {
  const invalidate = useInvalidateConnections();
  const refreshModule = useRefreshModuleCaches();
  return useMutation<unknown, unknown, ConnectionTarget>({
    mutationFn: ({ uuid }) => integrationsTestConnection(uuid),
    onSettled: (_data, _error, target) => {
      refreshModule(target, false);
      return invalidate();
    },
  });
};

export const useReconnectConnectionMutation = () => {
  return useMutation<ConnectSessionResponse, unknown, string>({
    mutationFn: (uuid) => integrationsReconnectConnection(uuid),
  });
};

export type { ConnectionRead };
