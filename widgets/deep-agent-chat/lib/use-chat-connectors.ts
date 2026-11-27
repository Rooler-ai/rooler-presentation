"use client";

/**
 * The "+" menu's connector switches: which connected apps the assistant may use in
 * one conversation (`disabled_connectors` — the integration ids switched OFF; `[]` =
 * all on). An existing thread reads it from its conversation and PATCHes the whole
 * list on each toggle; a new thread keeps the person's last choice (per browser) and
 * sends it with its first message (`startDeepMessage`'s `disabled_connectors`).
 */
import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  deepAgentKeys,
  useDeepConversationQuery,
  useUpdateDeepConversationMutation,
  type DeepConversationRead,
  useDeepAgentScope,
} from "@/features/deep-agent";
import {
  useConnectionsQuery,
  useProvidersQuery,
  type ConnectionRead,
} from "@/features/integrations";
import { useRememberedValue } from "@/shared/hooks";
import { showApiErrorToast } from "@/shared/ui";

const LAST_CHOICE_KEY = "ai-chat:disabled-connectors";

/**
 * A connection's integration id — what `args.tool`'s prefix and `disabled_connectors`
 * name. The backend means the connection's Nango provider config key, which the
 * connections API does not expose (2026-10-15); the provider key stands in for it until
 * it does. The one place to change when it lands.
 */
export const connectorId = (connection: ConnectionRead): string => connection.provider_key;

export interface ChatConnector {
  id: string;
  name: string;
  logoUrl: string | null;
}

const parseList = (raw: string | null): string[] => {
  try {
    const value: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
};

/** The person's last choice — read when a new thread's first message goes out. */
export function useLastConnectorChoice() {
  const { read, write } = useRememberedValue(LAST_CHOICE_KEY);
  return {
    readLastChoice: useCallback(() => parseList(read()), [read]),
    writeLastChoice: useCallback(
      (ids: string[]) => write(ids.length ? JSON.stringify(ids) : null),
      [write],
    ),
  };
}

/**
 * The apps the assistant can use — active connections, one per app (the backend
 * uses the person's own account, then the newest) — with logos from the catalogue.
 */
export function useChatConnectorList(): { connectors: ChatConnector[]; isPending: boolean } {
  const connections = useConnectionsQuery();
  const providers = useProvidersQuery();
  const logos = new Map((providers.data ?? []).map((p) => [p.key, p.logo_url ?? null]));
  const byId = new Map<string, ChatConnector>();
  for (const connection of connections.data?.items ?? []) {
    if (connection.status !== "active") continue;
    const id = connectorId(connection);
    if (byId.has(id)) continue;
    byId.set(id, {
      id,
      name: connection.provider_display_name,
      logoUrl: logos.get(connection.provider_key) ?? null,
    });
  }
  return {
    connectors: [...byId.values()].sort((a, b) => a.name.localeCompare(b.name)),
    isPending: connections.isPending,
  };
}

/** The switches' state for one thread (`null` — a new one) and the toggle. */
export function useConnectorSwitches(conversationUuid: string | null) {
  const { scopeKey } = useDeepAgentScope();
  const queryClient = useQueryClient();
  const conversation = useDeepConversationQuery(conversationUuid);
  const update = useUpdateDeepConversationMutation();
  const { readLastChoice, writeLastChoice } = useLastConnectorChoice();

  // A new thread's list lives here until its first message carries it.
  const [draft, setDraft] = useState<string[]>([]);
  useEffect(() => setDraft(readLastChoice()), [readLastChoice]);

  const disabled = conversationUuid ? (conversation.data?.disabled_connectors ?? []) : draft;

  const setEnabled = (id: string, enabled: boolean) => {
    const next = enabled
      ? disabled.filter((other) => other !== id)
      : [...new Set([...disabled, id])];
    writeLastChoice(next);
    if (!conversationUuid) {
      setDraft(next);
      return;
    }
    // Shown at once; the PATCH carries the whole list (the backend replaces it).
    const key = deepAgentKeys.detail(scopeKey, conversationUuid);
    const before = queryClient.getQueryData<DeepConversationRead>(key);
    if (before) queryClient.setQueryData(key, { ...before, disabled_connectors: next });
    update.mutate(
      { uuid: conversationUuid, data: { disabled_connectors: next } },
      {
        onError: (error) => {
          if (before) queryClient.setQueryData(key, before);
          showApiErrorToast(error, "Couldn't change the connector — please try again.");
        },
      },
    );
  };

  return { isEnabled: (id: string) => !disabled.includes(id), setEnabled };
}
