"use client";

import { isSupportRateLimited } from "@/shared/lib/posthog";
import { Button } from "@/shared/ui/components/button";
import { IconRefreshCw } from "@/shared/ui/icons";

import { useScrollRestore } from "../hooks/use-scroll-restore";
import { useSupportTickets } from "../hooks/use-support-chat";
import { useSupportChatStore } from "../model/support-chat-store";
import { SupportScreenHeader } from "./support-screen-header";
import { SupportTicketRow, SupportTicketRowSkeleton } from "./support-ticket-row";

/**
 * Every conversation, on the whole panel — what "Show all" on the home opens.
 * `scrollTop` is how far down the list stood when a conversation was opened
 * from it: coming back lands on the same rows.
 */
export function SupportConversations({ scrollTop }: { scrollTop: number }) {
  const { data: tickets, isPending, error, refetch } = useSupportTickets({ poll: true });
  const showThread = useSupportChatStore((s) => s.showThread);
  const scrollRef = useScrollRestore<HTMLDivElement>(scrollTop, Boolean(tickets?.length));
  // A refresh that fails keeps the list it already has — only a first load with
  // nothing to show is an error.
  const failed = Boolean(error) && !tickets;

  return (
    <div className="flex h-full flex-col">
      <SupportScreenHeader title="Your conversations" />
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 max-md:pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {isPending ? (
          <div className="space-y-1">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <SupportTicketRowSkeleton key={i} />
            ))}
          </div>
        ) : failed ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            {isSupportRateLimited(error) ? (
              // The list asks again on its own once the API's breather is over.
              <p className="text-sm text-label-secondary">
                Support is busy right now — we&apos;ll try again in a moment.
              </p>
            ) : (
              <>
                <p className="text-sm text-label-secondary">
                  Couldn&apos;t load your conversations.
                </p>
                <Button variant="outline" size="sm" onClick={() => void refetch()}>
                  <IconRefreshCw className="size-3.5" aria-hidden />
                  Retry
                </Button>
              </>
            )}
          </div>
        ) : !tickets?.length ? (
          <p className="flex h-full items-center justify-center text-sm text-label-secondary">
            No conversations yet.
          </p>
        ) : (
          <ul aria-label="Your conversations">
            {tickets.map((ticket) => (
              <li key={ticket.id}>
                <SupportTicketRow
                  ticket={ticket}
                  onOpen={() => showThread(ticket.id, scrollRef.current?.scrollTop ?? 0)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
