"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { markReported, reportError } from "@/shared/lib";
import {
  fetchSupportMessages,
  fetchSupportTickets,
  getSupportSessionId,
  isSupportRateLimited,
  markSupportTicketRead,
  onSupportChatReady,
  sendSupportMessage,
  SupportUnavailableError,
  supportBreadcrumb,
  SUPPORT_CHAT_UNAVAILABLE_MESSAGE,
  type SupportMessage,
  type SupportMessagesPage,
  type SupportSendResult,
  type SupportTicket,
} from "@/shared/lib/posthog";
import { realtimeClient } from "@/shared/realtime/client";
import { showErrorToast } from "@/shared/ui/toast-helpers";

import { supportChatKeys } from "../api/query-keys";
import { useSupportChatStore } from "../model/support-chat-store";
import {
  hasSupportRealtimeDelivered,
  supportPollInterval,
  type SupportPollPace,
} from "../realtime/support-realtime";

/**
 * How often the open thread / the home list ask PostHog for news. The widget
 * API itself has no push; the backend relays the team's replies as realtime
 * events (BAC-528), and once those are seen to arrive the polling drops to
 * the slower pace — see `supportPollInterval`.
 */
const THREAD_POLL: SupportPollPace = { fast: 5_000, live: 30_000 };
const TICKETS_POLL: SupportPollPace = { fast: 15_000, live: 60_000 };
/**
 * With the chat closed only the sidebar's unread badge is asking — at half the
 * pace PostHog's own widget keeps while closed (15 s), and not at all in a
 * hidden tab. Without it a reply would reach the badge only when the tab is
 * left and come back to.
 */
const BADGE_POLL: SupportPollPace = { fast: 30_000, live: 300_000 };
/** A thread is read in pages of 50; this caps a runaway history. */
const MAX_MESSAGE_PAGES = 10;

/** Expected failures stay breadcrumbs; anything else is a bug worth an event. */
const isExpected = (error: unknown) =>
  error instanceof SupportUnavailableError || isSupportRateLimited(error);

/**
 * The app's query / mutation caches report every failure they see; an expected
 * one is marked as handled here, at the source, and left as a breadcrumb.
 */
const quietly = async <T>(label: string, run: () => Promise<T>): Promise<T> => {
  try {
    return await run();
  } catch (error) {
    if (isExpected(error)) {
      markReported(error);
      supportBreadcrumb(`${label} failed`, { error: String(error) });
    }
    throw error;
  }
};

const retryUnlessExpected = (failureCount: number, error: unknown) =>
  !isExpected(error) && failureCount < 2;

const pollEvery =
  (pace: SupportPollPace) =>
  (query: { state: { error: unknown } }): number =>
    supportPollInterval(pace, {
      rateLimited: isSupportRateLimited(query.state.error),
      delivered: hasSupportRealtimeDelivered(),
      connected: realtimeClient.getStatus() === "connected",
    });

/**
 * The browser's support session id, once the conversations module is up. The
 * chat and the sidebar badge usually mount before it is, so they wait for
 * `$conversations_loaded`.
 */
export function useSupportSessionId(): string | null {
  // Read in the effect only — never during the server render of the sidebar.
  const [sessionId, setSessionId] = useState<string | null>(null);

  useEffect(() => {
    const read = () => setSessionId(getSupportSessionId());
    read();
    return onSupportChatReady(read);
  }, []);

  return sessionId;
}

/** Newest activity first: the last message's time, a ticket nobody wrote in yet by its creation. */
export const byLatestActivity = (a: SupportTicket, b: SupportTicket) =>
  (b.last_message_at ?? b.created_at).localeCompare(a.last_message_at ?? a.created_at);

/**
 * This browser's tickets, newest activity first. `poll` is the open chat's
 * pace; without it the list is the sidebar badge's, asked at `BADGE_POLL` and
 * whenever the tab comes back into view.
 */
export function useSupportTickets({ poll = false }: { poll?: boolean } = {}) {
  const sessionId = useSupportSessionId();
  return useQuery({
    queryKey: supportChatKeys.tickets(sessionId),
    queryFn: () =>
      quietly("tickets", async () => [...(await fetchSupportTickets())].sort(byLatestActivity)),
    enabled: sessionId !== null,
    staleTime: 10_000,
    refetchOnWindowFocus: true,
    refetchInterval: pollEvery(poll ? TICKETS_POLL : BADGE_POLL),
    retry: retryUnlessExpected,
  });
}

/** Unread replies across this browser's tickets — the Support entry's badge. */
export function useSupportUnreadCount(): number {
  const { data } = useSupportTickets();
  return useMemo(
    () => (data ?? []).reduce((total, ticket) => total + (ticket.unread_count ?? 0), 0),
    [data],
  );
}

/** Every page of one ticket, oldest first, internal notes dropped. */
export async function fetchWholeThread(ticketId: string): Promise<SupportMessagesPage> {
  let page = await fetchSupportMessages(ticketId);
  const messages = [...page.messages];
  for (let i = 1; page.has_more && i < MAX_MESSAGE_PAGES; i += 1) {
    const last = messages.at(-1);
    if (!last) break;
    page = await fetchSupportMessages(ticketId, last.created_at);
    messages.push(...page.messages.filter((m) => !messages.some((seen) => seen.id === m.id)));
  }
  return { ...page, messages: messages.filter((m) => !m.is_private) };
}

export function useSupportMessages(ticketId: string | null, { poll }: { poll: boolean }) {
  const sessionId = useSupportSessionId();
  return useQuery({
    queryKey: supportChatKeys.messages(sessionId, ticketId ?? "new"),
    queryFn: () => quietly("messages", () => fetchWholeThread(ticketId as string)),
    enabled: sessionId !== null && ticketId !== null,
    staleTime: 2_000,
    refetchInterval: poll ? pollEvery(THREAD_POLL) : false,
    retry: retryUnlessExpected,
  });
}

/**
 * Tell Support the thread was read and clear its count in the cached list, so
 * the badge drops at once. An expected failure (429, Support unreachable) stays
 * a breadcrumb; anything else is reported.
 */
export async function markThreadRead(
  queryClient: QueryClient,
  sessionId: string | null,
  ticketId: string,
): Promise<void> {
  try {
    await markSupportTicketRead(ticketId);
    queryClient.setQueryData<SupportTicket[]>(supportChatKeys.tickets(sessionId), (tickets) =>
      tickets?.map((t) => (t.id === ticketId ? { ...t, unread_count: 0 } : t)),
    );
  } catch (error: unknown) {
    if (isExpected(error)) supportBreadcrumb("mark as read failed", { error: String(error) });
    else reportError(error, { tags: { feature: "support-chat" } });
  }
}

/**
 * Mark the thread read whenever it shows replies the person hasn't seen —
 * on open and each time a poll brings one in — so the badge clears.
 */
export function useMarkSupportThreadRead(ticketId: string | null, unread: number) {
  const queryClient = useQueryClient();
  const sessionId = useSupportSessionId();
  const inFlight = useRef(false);

  useEffect(() => {
    if (!ticketId || unread === 0 || inFlight.current) return;
    inFlight.current = true;
    void markThreadRead(queryClient, sessionId, ticketId).finally(() => {
      inFlight.current = false;
    });
  }, [ticketId, unread, sessionId, queryClient]);
}

export interface SendSupportMessageInput {
  text: string;
  /** `null` starts a new conversation. */
  ticketId: string | null;
}

const PENDING_PREFIX = "pending-";
export const isPendingMessage = (message: SupportMessage) => message.id.startsWith(PENDING_PREFIX);

/**
 * Send a message, shown at once in the thread. A first message moves the view
 * onto the ticket it created; a failure takes the bubble back out and says why.
 */
export function useSendSupportMessage() {
  const queryClient = useQueryClient();
  const sessionId = useSupportSessionId();
  const showThread = useSupportChatStore((s) => s.showThread);

  return useMutation<
    SupportSendResult,
    Error,
    SendSupportMessageInput,
    { pendingId: string | null }
  >({
    mutationFn: ({ text, ticketId }) => quietly("send", () => sendSupportMessage(text, ticketId)),
    onMutate: async ({ text, ticketId }) => {
      if (!ticketId) return { pendingId: null };
      const key = supportChatKeys.messages(sessionId, ticketId);
      await queryClient.cancelQueries({ queryKey: key });
      const pendingId = `${PENDING_PREFIX}${Date.now()}`;
      queryClient.setQueryData<SupportMessagesPage>(key, (page) =>
        page
          ? {
              ...page,
              messages: [
                ...page.messages,
                {
                  id: pendingId,
                  content: text,
                  author_type: "customer",
                  created_at: new Date().toISOString(),
                  is_private: false,
                },
              ],
            }
          : page,
      );
      return { pendingId };
    },
    onSuccess: (result, { text, ticketId }) => {
      if (ticketId === null) {
        // Seed the new ticket's thread from the send itself, so the view moves onto it
        // with the message in place instead of flashing a skeleton.
        queryClient.setQueryData<SupportMessagesPage>(
          supportChatKeys.messages(sessionId, result.ticket_id),
          {
            ticket_id: result.ticket_id,
            ticket_status: result.ticket_status,
            has_more: false,
            unread_count: 0,
            messages: [
              {
                id: result.message_id,
                content: text,
                author_type: "customer",
                created_at: result.created_at,
                is_private: false,
              },
            ],
          },
        );
        showThread(result.ticket_id);
      }
      void queryClient.invalidateQueries({
        queryKey: supportChatKeys.messages(sessionId, result.ticket_id),
      });
      void queryClient.invalidateQueries({ queryKey: supportChatKeys.tickets(sessionId) });
    },
    onError: (error, { ticketId }, context) => {
      if (ticketId && context?.pendingId) {
        queryClient.setQueryData<SupportMessagesPage>(
          supportChatKeys.messages(sessionId, ticketId),
          (page) =>
            page && {
              ...page,
              messages: page.messages.filter((m) => m.id !== context.pendingId),
            },
        );
      }
      showErrorToast(
        isSupportRateLimited(error)
          ? "You're sending messages too quickly. Wait a moment and try again."
          : error instanceof SupportUnavailableError
            ? SUPPORT_CHAT_UNAVAILABLE_MESSAGE
            : "Your message wasn't sent. Please try again.",
      );
    },
  });
}
