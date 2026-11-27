import type { QueryClient, InfiniteData } from "@tanstack/react-query";
import type { QueryScope } from "@/shared/api/create-query-keys";
import type { CursorPageDeepMessageRead } from "../model/types";
import { deepAgentKeys } from "../api/query-keys";
import type { DeepMessageRead } from "../model/types";

/**
 * Append one message straight into the active-branch `history` cache — no
 * network round trip. Used both right after a send (the 202 response
 * already carries the user message's real uuid + content) and on
 * `ai.run.completed` of a reply that called no tool (the event already carries
 * the assistant reply's real uuid + content) — in both cases invalidating and
 * refetching the whole cached history would just re-fetch data we already have
 * in full. A reply that called tools is refetched instead: its steps are saved
 * as separate messages the event does not carry.
 *
 * No-op if the conversation's history isn't cached yet (e.g. the very first
 * message of a brand-new conversation, before its `useDeepMessagesHistoryQuery`
 * has ever mounted) — that case gets its one legitimate natural fetch once
 * `conversationUuid` flips non-null instead.
 */
/**
 * The cached history without `messageUuid` and everything after it. The pages
 * stay as they are up to that message; the one holding it is cut there and the
 * later ones go. Untouched (same object) when the message is not cached.
 */
export function withoutMessageAndAfter(
  data: InfiniteData<CursorPageDeepMessageRead>,
  messageUuid: string,
): InfiniteData<CursorPageDeepMessageRead> {
  const pageIndex = data.pages.findIndex((page) =>
    page.items?.some((message) => message.uuid === messageUuid),
  );
  if (pageIndex === -1) return data;
  const page = data.pages[pageIndex]!;
  const items = (page.items ?? []).slice();
  const cut = items.findIndex((message) => message.uuid === messageUuid);
  const kept = items.slice(0, cut);
  const pages = data.pages.slice(0, pageIndex);
  pages.push({
    ...page,
    items: kept,
    meta: { ...page.meta, newest: kept[kept.length - 1]?.uuid ?? page.meta.newest },
  });
  return { ...data, pages, pageParams: data.pageParams.slice(0, pageIndex + 1) };
}

/**
 * Take a reply and everything under it out of the active-branch `history`
 * cache — a regenerate forks there, so the old reply is no longer on the
 * branch the thread shows. The new one streams into its place; the completed
 * run then reads the history back (see `useDeepAgentRealtime`), which also
 * brings the forked reply's `sibling_count` for the "1 of 2" switcher.
 */
export function dropHistoryFromMessage(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  conversationUuid: string,
  messageUuid: string,
) {
  queryClient.setQueryData<InfiniteData<CursorPageDeepMessageRead>>(
    deepAgentKeys.history(scopeKey, conversationUuid),
    (old) => (old ? withoutMessageAndAfter(old, messageUuid) : old),
  );
}

export function patchHistoryWithMessage(
  queryClient: QueryClient,
  scopeKey: QueryScope,
  conversationUuid: string,
  message: DeepMessageRead,
) {
  queryClient.setQueryData<InfiniteData<CursorPageDeepMessageRead>>(
    deepAgentKeys.history(scopeKey, conversationUuid),
    (old) => {
      if (!old || old.pages.length === 0) return old;
      const lastIndex = old.pages.length - 1;
      const lastPage = old.pages[lastIndex];
      if (!lastPage || lastPage.items?.some((m) => m.uuid === message.uuid)) return old;
      const pages = [...old.pages];
      pages[lastIndex] = {
        ...lastPage,
        items: [...(lastPage.items ?? []), message],
        meta: { ...lastPage.meta, newest: message.uuid },
      };
      return { ...old, pages };
    },
  );
}
