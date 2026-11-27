"use client";

import type { EnrichedDialogResult, LoadDialogsResponse } from "@/shared/api/generated/models";
import { queryClient } from "@/shared/api/query-client";
import { readScopeKeyFromLocation } from "@/shared/tenancy";

import { telegramKeys } from "./query-keys";

/**
 * Local edits to the cached dialog list — the realtime feed bumping an unread
 * badge, a read receipt clearing one, a deleted conversation disappearing.
 *
 * These used to be Zustand actions on a store that mirrored the list. The list
 * is a query cache entry now, so they write to it directly. `setQueriesData`
 * with the list prefix rather than one exact key: the key carries the request
 * options (`limit`, `unread_only`, …), and an edit is true for every variant
 * that happens to be cached, not only the one the caller knows about.
 *
 * `unread_count` is recomputed from the list after every edit, exactly as the
 * store did — it counts CHATS with something unread, and a local edit that left
 * the server's figure alone would show a badge that disagrees with the rows.
 */

/**
 * Every cached dialog list of the page's scope (read from the URL + cached
 * context, like the hooks' key), whatever session and options it was fetched
 * with. Another selection's lists are left alone: they refetch when shown again.
 */
const listPrefix = () => [...telegramKeys.all(readScopeKeyFromLocation()), "dialogs"] as const;
/** Search results are a second, independently keyed list of the same rows. */
const searchPrefix = () =>
  [...telegramKeys.all(readScopeKeyFromLocation()), "dialogSearch"] as const;

/**
 * Which account's lists an edit is about. Several Telegram accounts can be
 * connected at once, each with its own dialog list keyed by session uuid; a
 * message to account B must not bump a badge in account A's list. A
 * notification that names no session (the service's auto-reconnect path
 * leaves `session_uuid` null) edits every list, as before.
 */
export type DialogCacheScope = { sessionUuid?: string | null };

const listKey = (scope?: DialogCacheScope): readonly unknown[] =>
  scope?.sessionUuid ? [...listPrefix(), scope.sessionUuid] : listPrefix();
const searchKey = (scope?: DialogCacheScope): readonly unknown[] =>
  scope?.sessionUuid ? [...searchPrefix(), scope.sessionUuid] : searchPrefix();

type DialogPatch = (dialog: EnrichedDialogResult) => EnrichedDialogResult;

const countUnread = (dialogs: EnrichedDialogResult[]): number =>
  dialogs.filter((dialog) => (dialog.unread_count ?? 0) > 0).length;

/** Apply `patch` to the one dialog with this id, in every cached list of the scope. */
function patchDialog(dialogId: number, patch: DialogPatch, scope?: DialogCacheScope): void {
  const update = (previous: LoadDialogsResponse | undefined) => {
    if (!previous?.dialogs) return previous;
    if (!previous.dialogs.some((dialog) => dialog.id === dialogId)) return previous;

    const dialogs = previous.dialogs.map((dialog) =>
      dialog.id === dialogId ? patch(dialog) : dialog,
    );
    return { ...previous, dialogs, unread_count: countUnread(dialogs) };
  };

  queryClient.setQueriesData<LoadDialogsResponse>({ queryKey: listKey(scope) }, update);
  queryClient.setQueriesData<LoadDialogsResponse>({ queryKey: searchKey(scope) }, update);
}

/** Clear a chat's unread badge — called after the read receipt lands. */
export function markDialogReadInCache(dialogId: number): void {
  patchDialog(dialogId, (dialog) => ({ ...dialog, unread_count: 0 }));
}

/** A message arrived in a chat we already know about. */
export function incrementDialogUnreadInCache(
  dialogId: number,
  lastMessageDate?: string,
  scope?: DialogCacheScope,
): void {
  const stamp = lastMessageDate || new Date().toISOString();
  patchDialog(
    dialogId,
    (dialog) => ({
      ...dialog,
      unread_count: (dialog.unread_count ?? 0) + 1,
      last_message_date: stamp,
    }),
    scope,
  );
}

/**
 * The account itself wrote in this chat from another device: the conversation
 * moves up on its new date, but nothing is unread for the person who sent it.
 */
export function touchDialogInCache(
  dialogId: number,
  lastMessageDate?: string,
  scope?: DialogCacheScope,
): void {
  const stamp = lastMessageDate || new Date().toISOString();
  patchDialog(dialogId, (dialog) => ({ ...dialog, last_message_date: stamp }), scope);
}

/** The conversation is gone; drop it from every cached list. */
export function removeDialogFromCache(dialogId: number): void {
  const update = (previous: LoadDialogsResponse | undefined) => {
    if (!previous?.dialogs) return previous;
    const dialogs = previous.dialogs.filter((dialog) => dialog.id !== dialogId);
    if (dialogs.length === previous.dialogs.length) return previous;

    return {
      ...previous,
      dialogs,
      total_count: Math.max(0, (previous.total_count ?? 0) - 1),
      unread_count: countUnread(dialogs),
    };
  };

  queryClient.setQueriesData<LoadDialogsResponse>({ queryKey: listPrefix() }, update);
  queryClient.setQueriesData<LoadDialogsResponse>({ queryKey: searchPrefix() }, update);
}

/**
 * A message arrived in a chat that is not in the list yet — the realtime feed
 * knows only what the notification carried, so the rest is left blank until the
 * next refetch fills it in. Only the plain lists get the new row: a search
 * result set answers a query this chat was never matched against.
 */
export function upsertDialogInCache(
  partial: Partial<EnrichedDialogResult> & { id: number },
  scope?: DialogCacheScope,
): void {
  queryClient.setQueriesData<LoadDialogsResponse>(
    { queryKey: listKey(scope) },
    (previous: LoadDialogsResponse | undefined) => {
      if (!previous?.dialogs) return previous;

      const existing = previous.dialogs.find((dialog) => dialog.id === partial.id);
      if (existing) {
        const dialogs = previous.dialogs.map((dialog) =>
          dialog.id === partial.id ? { ...dialog, ...partial } : dialog,
        );
        return { ...previous, dialogs, unread_count: countUnread(dialogs) };
      }

      const dialogs = [
        ...previous.dialogs,
        {
          type: partial.id < 0 ? "group" : "user",
          unread_count: 1,
          last_message_date: new Date().toISOString(),
          ...partial,
        } as EnrichedDialogResult,
      ];
      return {
        ...previous,
        dialogs,
        total_count: (previous.total_count ?? 0) + 1,
        unread_count: countUnread(dialogs),
      };
    },
  );
}

/** Every cached dialog of the scope, de-duplicated across the lists — for the lookup below. */
function readCachedDialogs(scope?: DialogCacheScope): EnrichedDialogResult[] {
  const lists = queryClient.getQueriesData<LoadDialogsResponse>({ queryKey: listKey(scope) });
  const seen = new Map<number, EnrichedDialogResult>();
  for (const [, response] of lists) {
    for (const dialog of response?.dialogs ?? []) {
      if (!seen.has(dialog.id)) seen.set(dialog.id, dialog);
    }
  }
  return [...seen.values()];
}

/** The cached dialog with this id, or `null`. */
export function findCachedDialog(
  dialogId: number,
  scope?: DialogCacheScope,
): EnrichedDialogResult | null {
  return readCachedDialogs(scope).find((dialog) => dialog.id === dialogId) ?? null;
}
