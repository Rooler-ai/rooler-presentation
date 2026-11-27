"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { GroupRead } from "@/shared/api/generated/models";
import {
  telegramBotCreateGroupConnectCode,
  telegramBotDisconnectBotGroup,
  telegramBotDriverTelegramGroups,
  telegramBotListBotGroups,
  telegramBotUpdateBotGroup,
} from "@/shared/api/generated/telegram-bot/telegram-bot";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";

import { telegramBotCompanyKeys } from "../api/query-keys";
import { groupNotifies, withGroupNotify } from "../lib/group-settings";
import type { GroupConnectPurpose, GroupNotifyKey } from "../model/group";
import { useScopeKey } from "@/shared/tenancy";

/** Runs after a group write lands — e.g. Safety refreshes its `safety_groups`. */
export type GroupWriteOptions = { onChanged?: () => unknown };

/**
 * `GET /telegram-bot/groups` (`integration:read`): every group connected to the
 * company, newest first, `left` ones included. Off without the permission.
 */
export function useTelegramGroupsQuery(options: { refetchInterval?: number | false } = {}) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.INTEGRATION_READ);
  return useQuery({
    queryKey: telegramBotCompanyKeys.groups(scopeKey),
    queryFn: () => telegramBotListBotGroups(),
    enabled: Boolean(scopeKey) && canRead,
    refetchInterval: options.refetchInterval,
    refetchIntervalInBackground: Boolean(options.refetchInterval),
  });
}

/**
 * `GET /telegram-bot/drivers/{uuid}/groups` (`driver:read`): the group(s) a
 * `/connect` code attributed to this driver — usually one, their own dispatch
 * group. A straight DB lookup, not a live Telegram membership check.
 */
export function useDriverTelegramGroupsQuery(driverUuid: string) {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.DRIVER_READ);
  return useQuery({
    queryKey: telegramBotCompanyKeys.driverGroups(scopeKey, driverUuid),
    queryFn: () => telegramBotDriverTelegramGroups(driverUuid),
    enabled: Boolean(scopeKey) && Boolean(driverUuid) && canRead,
  });
}

/**
 * `PATCH /telegram-bot/groups/{uuid}` with one `notify_*` (`integration:update`).
 * Saves at once: the list cache flips first and rolls back if the write fails.
 */
export function useUpdateTelegramGroupMutation({ onChanged }: GroupWriteOptions = {}) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const key = telegramBotCompanyKeys.groups(scopeKey);
  return useMutation({
    mutationKey: ["telegram-bot", "groups", "update"],
    mutationFn: ({
      groupUuid,
      notify,
      on,
    }: {
      groupUuid: string;
      notify: GroupNotifyKey;
      on: boolean;
    }) => telegramBotUpdateBotGroup(groupUuid, { [notify]: on }),
    onMutate: async ({ groupUuid, notify, on }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<GroupRead[]>(key)?.find((g) => g.uuid === groupUuid);
      queryClient.setQueryData<GroupRead[]>(key, (groups) =>
        groups?.map((g) => (g.uuid === groupUuid ? withGroupNotify(g, notify, on) : g)),
      );
      return { previous: before ? groupNotifies(before.settings, notify) : undefined };
    },
    onError: (error, { groupUuid, notify }, context) => {
      // Undo only this switch — a whole-list snapshot would also undo other switches in flight.
      const previous = context?.previous;
      if (previous !== undefined) {
        queryClient.setQueryData<GroupRead[]>(key, (groups) =>
          groups?.map((g) => (g.uuid === groupUuid ? withGroupNotify(g, notify, previous) : g)),
        );
      }
      showApiErrorToast(error, "Couldn't change the group.");
    },
    onSuccess: (group) => {
      queryClient.setQueryData<GroupRead[]>(key, (groups) =>
        groups?.map((g) => (g.uuid === group.uuid ? group : g)),
      );
      void Promise.resolve(onChanged?.()).catch(logger.captureException);
    },
  });
}

/** `DELETE /telegram-bot/groups/{uuid}` (`integration:delete`). The bot stays in the chat. */
export function useDisconnectTelegramGroupMutation({ onChanged }: GroupWriteOptions = {}) {
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["telegram-bot", "groups", "disconnect"],
    mutationFn: (groupUuid: string) => telegramBotDisconnectBotGroup(groupUuid),
    onError: (error) => showApiErrorToast(error, "Couldn't disconnect the group."),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: telegramBotCompanyKeys.groups(scopeKey) }),
        onChanged?.(),
      ]),
  });
}

/** May the viewer make a connect code for this purpose (the endpoint's checks)? */
export function useCanConnectTelegramGroup(purpose: GroupConnectPurpose): boolean {
  const canCreate = useCan(PERMISSIONS.INTEGRATION_CREATE);
  const canReadSafety = useCan(PERMISSIONS.SAFETY_EVENT_READ);
  return canCreate && (purpose !== "safety_events" || canReadSafety);
}

/**
 * `POST /telegram-bot/groups/connect-code` — a single-use `/connect` command,
 * valid `expires_in` seconds. `integration:create` (+ `safety_event:read` for
 * a safety-events code). `driverUuid` attributes the connected group to one
 * driver (their own dispatch group) instead of just the company — read back
 * by `useDriverTelegramGroupsQuery`.
 */
export function useCreateGroupConnectCodeMutation() {
  return useMutation({
    mutationKey: ["telegram-bot", "groups", "connect-code"],
    mutationFn: ({
      purpose,
      driverUuid,
    }: {
      purpose: GroupConnectPurpose;
      driverUuid?: string | null;
    }) =>
      telegramBotCreateGroupConnectCode(
        purpose || driverUuid ? { purpose: purpose ?? undefined, driver_uuid: driverUuid } : {},
      ),
    onError: (error) => showApiErrorToast(error, "Couldn't create a connect code."),
  });
}
