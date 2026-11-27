"use client";

import { Fragment, useMemo, useState } from "react";
import { useReducedMotion } from "motion/react";

import { useMe } from "@/entities/user";
import { cn } from "@/shared/lib/cn";
import { getInitials } from "@/shared/lib/format";
import { isSupportRateLimited } from "@/shared/lib/posthog";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconCheckCircle, IconChevronDown, IconRefreshCw } from "@/shared/ui/icons";

import {
  isPendingMessage,
  useMarkSupportThreadRead,
  useSendSupportMessage,
  useSupportMessages,
  useSupportTickets,
} from "../hooks/use-support-chat";
import { useStickToBottom } from "../hooks/use-stick-to-bottom";
import { useSupportConfig } from "../hooks/use-support-config";
import {
  authorNameOf,
  groupMessages,
  SUPPORT_TEAM_NAME,
  type MessageGroup,
} from "../lib/group-messages";
import {
  firstNameOf,
  formatDayDivider,
  formatMessageTime,
  isResolved,
  isSameCalendarDay,
} from "../lib/support-format";
import { previewOf } from "../model/support-attachments";
import { SupportComposer } from "./support-composer";
import { SupportMessageContent } from "./support-message-content";
import { SupportScreenHeader } from "./support-screen-header";

export function SupportThread({ ticketId }: { ticketId: string | null }) {
  const { data: tickets } = useSupportTickets({ poll: true });
  const ticket = ticketId ? tickets?.find((t) => t.id === ticketId) : undefined;
  const { data: page, isPending, error, refetch } = useSupportMessages(ticketId, { poll: true });
  const send = useSendSupportMessage();
  const { content } = useSupportConfig();
  // A poll that fails keeps the conversation on screen — only a first load with
  // nothing to show is an error.
  const failed = Boolean(error) && !page;

  useMarkSupportThreadRead(ticketId, Math.max(page?.unread_count ?? 0, ticket?.unread_count ?? 0));

  const messages = useMemo(() => {
    const list = page?.messages ?? [];
    // A first message has no ticket to sit in yet: draw it from the mutation until it does.
    if (!ticketId && send.isPending && send.variables) {
      return [
        {
          id: "pending-first",
          content: send.variables.text,
          author_type: "customer" as const,
          created_at: new Date().toISOString(),
          is_private: false,
        },
      ];
    }
    return list;
  }, [page?.messages, ticketId, send.isPending, send.variables]);

  const groups = useMemo(() => groupMessages(messages), [messages]);
  const status = ticket?.status ?? page?.ticket_status;

  const reduceMotion = useReducedMotion();
  const { scrollRef, onScroll, jumpToBottom, unseen } = useStickToBottom(ticketId, messages);

  // For a screen reader: a reply that arrives while the thread is open is read out —
  // the history that was already there when it opened is not.
  const [openedWith, setOpenedWith] = useState<{ key: string; lastId: string | null } | null>(null);
  if (ticketId && page && openedWith?.key !== ticketId) {
    setOpenedWith({ key: ticketId, lastId: messages.at(-1)?.id ?? null });
  }
  const newest = messages.at(-1);
  const announcement =
    newest &&
    openedWith?.key === ticketId &&
    newest.id !== openedWith.lastId &&
    newest.author_type !== "customer"
      ? `${authorNameOf(newest)} says: ${previewOf(newest.content) || "sent a file"}`
      : "";

  return (
    <div className="flex h-full flex-col">
      {/* Under the name, the team's own promise — when the backend's config carries one. */}
      <SupportScreenHeader title={SUPPORT_TEAM_NAME} subtitle={content.replyTime} />

      <div className="relative min-h-0 flex-1">
        {/* A log that does not announce itself: opening a thread would read the whole
            history out. New replies are announced from the status line below. */}
        <div
          ref={scrollRef}
          onScroll={onScroll}
          role="log"
          aria-live="off"
          aria-label="Messages"
          className="h-full overflow-y-auto overscroll-contain bg-surface-secondary px-4 py-4"
        >
          {ticketId && isPending ? (
            <ThreadSkeleton />
          ) : ticketId && failed ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              {isSupportRateLimited(error) ? (
                // The thread asks again on its own once the API's breather is over.
                <p className="text-sm text-label-secondary">
                  Support is busy right now — we&apos;ll try again in a moment.
                </p>
              ) : (
                <>
                  <p className="text-sm text-label-secondary">
                    Couldn&apos;t load this conversation.
                  </p>
                  <Button variant="outline" size="sm" onClick={() => void refetch()}>
                    <IconRefreshCw className="size-3.5" aria-hidden />
                    Retry
                  </Button>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <Welcome />
              {groups.map((group, index) => {
                const first = group.messages[0];
                const previous = groups[index - 1]?.messages.at(-1);
                const newDay =
                  !!first &&
                  (!previous || !isSameCalendarDay(previous.created_at, first.created_at));
                return (
                  <Fragment key={group.key}>
                    {newDay && first ? (
                      <DayDivider label={formatDayDivider(first.created_at)} />
                    ) : null}
                    <MessageGroupView group={group} />
                  </Fragment>
                );
              })}
              {isResolved(status) ? (
                <div className="flex items-center justify-center gap-1.5 py-1 text-xs text-label-secondary">
                  <IconCheckCircle className="size-3.5 text-accent-green" aria-hidden />
                  This conversation was marked as resolved
                </div>
              ) : null}
            </div>
          )}
        </div>
        <p role="status" className="sr-only">
          {announcement}
        </p>
        {/* Replies that came in while the reader was up in the history. */}
        {unseen > 0 ? (
          <button
            type="button"
            onClick={() => jumpToBottom(!reduceMotion)}
            className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-surface py-1.5 pr-3 pl-2 text-xs font-medium text-label shadow-md transition-colors hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <IconChevronDown className="size-4" aria-hidden />
            {unseen === 1 ? "New message" : `${unseen} new messages`}
          </button>
        ) : null}
      </div>

      <SupportComposer
        // A new conversation starts with the keyboard up; an existing one is read first —
        // on a phone the keyboard would cover half of it.
        autoFocus={ticketId ? "with-keyboard" : "always"}
        disabled={send.isPending && !ticketId}
        placeholder={ticketId ? "Reply…" : "Describe what's going on…"}
        onSend={(text) => send.mutate({ text, ticketId })}
      />
    </div>
  );
}

/** The team's opening line — drawn locally, never sent, so every thread starts friendly. */
function Welcome() {
  const { user } = useMe();
  const firstName = firstNameOf(user?.full_name);
  return (
    <div className="flex items-end gap-2">
      <TeamAvatar name={SUPPORT_TEAM_NAME} />
      <div className="max-w-[80%] rounded-2xl rounded-bl-md border border-line bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-label shadow-xs">
        Hi{firstName ? ` ${firstName}` : ""}! 👋 Tell us what&apos;s going on and we&apos;ll get
        back to you right here.
      </div>
    </div>
  );
}

function DayDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 py-1" role="separator">
      <span className="h-px flex-1 bg-line" />
      <span className="text-[11px] font-medium tracking-wide text-label-secondary uppercase">
        {label}
      </span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

function TeamAvatar({ name, isAi = false }: { name: string; isAi?: boolean }) {
  return (
    <Avatar className="size-7 shrink-0">
      <AvatarFallback
        className={cn(
          "text-[10px] font-semibold",
          isAi ? "bg-riley text-riley-foreground" : "bg-primary-disabled-light text-primary",
        )}
      >
        {isAi ? "AI" : getInitials(name)}
      </AvatarFallback>
    </Avatar>
  );
}

function MessageGroupView({ group }: { group: MessageGroup }) {
  const last = group.messages.at(-1);
  const pending = last ? isPendingMessage(last) : false;

  if (group.fromCustomer) {
    return (
      <div className="flex flex-col items-end gap-1">
        {group.messages.map((message, i) => (
          <div
            key={message.id}
            className={cn(
              "max-w-[80%] rounded-2xl bg-primary px-3.5 py-2.5 text-primary-foreground",
              i === group.messages.length - 1 && "rounded-br-md",
              isPendingMessage(message) && "opacity-70",
            )}
          >
            <SupportMessageContent message={message} />
          </div>
        ))}
        <span className="px-1 text-[11px] text-label-secondary">
          {pending ? "Sending…" : formatMessageTime(last?.created_at)}
        </span>
      </div>
    );
  }

  // The name and the time sit in the bubbles' column (`pl-10` = avatar + gap + their
  // own 4px inset), outside the avatar's row — so the avatar lines up with the last
  // bubble, not with the time under it.
  return (
    <div className="flex flex-col gap-1">
      <span className="truncate pr-4 pl-10 text-[11px] font-medium text-label-secondary">
        {group.authorName}
        {group.isAi ? " · AI assistant" : ""}
      </span>
      <div className="flex items-end gap-2">
        <TeamAvatar name={group.authorName} isAi={group.isAi} />
        {/* `flex-1`: the bubbles' 85% is of the row, not of the widest bubble — a short
            reply would otherwise wrap inside a box narrower than its own text. */}
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          {group.messages.map((message, i) => (
            <div
              key={message.id}
              className={cn(
                "max-w-[85%] rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-label shadow-xs",
                i === group.messages.length - 1 && "rounded-bl-md",
              )}
            >
              <SupportMessageContent message={message} />
            </div>
          ))}
        </div>
      </div>
      <span className="pl-10 text-[11px] text-label-secondary">
        {formatMessageTime(last?.created_at)}
      </span>
    </div>
  );
}

function ThreadSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-end gap-2">
        <Skeleton className="size-7 rounded-full" />
        <Skeleton className="h-14 w-2/3 rounded-2xl" />
      </div>
      <div className="flex justify-end">
        <Skeleton className="h-10 w-1/2 rounded-2xl" />
      </div>
      <div className="flex items-end gap-2">
        <Skeleton className="size-7 rounded-full" />
        <Skeleton className="h-20 w-3/4 rounded-2xl" />
      </div>
    </div>
  );
}
