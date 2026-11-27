"use client";

import { cn } from "@/shared/lib/cn";
import type { SupportTicket } from "@/shared/lib/posthog";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconChevronRight, IconMessageTextSquare } from "@/shared/ui/icons";
import { StatusBadge } from "@/shared/ui/status-badge";

import {
  formatListTime,
  formatUnreadCount,
  isResolved,
  TICKET_STATUS_LABEL,
} from "../lib/support-format";
import { previewOf } from "../model/support-attachments";

/** A row of a list in the chat: the hover wash, and a ring drawn inside it so a scrolling list can't clip it. */
export const supportRowClass =
  "group flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset";

export const supportRowChevronClass =
  "size-4 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none";

/** One conversation — on the home's card and on the full list alike. */
export function SupportTicketRow({
  ticket,
  onOpen,
}: {
  ticket: SupportTicket;
  onOpen: () => void;
}) {
  const unreadCount = ticket.unread_count ?? 0;
  const unread = unreadCount > 0;
  const resolved = isResolved(ticket.status);

  return (
    <button type="button" onClick={onOpen} className={supportRowClass}>
      <span
        aria-hidden
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full",
          resolved ? "bg-surface-secondary text-label-tertiary" : "bg-primary/10 text-primary",
        )}
      >
        <IconMessageTextSquare className="size-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className={cn("truncate text-sm text-label", unread && "font-semibold")}>
            {previewOf(ticket.last_message) || "New conversation"}
          </span>
          <span className="shrink-0 text-xs text-label-secondary">
            {formatListTime(ticket.last_message_at ?? ticket.created_at)}
          </span>
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-label-secondary">
          {/* The app's status canon — a dot and a label. The brand colour marks a
              conversation still in work; the label keeps the text colour, which reads
              on every appearance (brand text on a brand tint did not). */}
          <StatusBadge
            label={TICKET_STATUS_LABEL[ticket.status] ?? ticket.status}
            color={resolved ? "var(--label-tertiary)" : "var(--primary)"}
            className="shrink-0 gap-1.5 text-xs"
          />
          {/* A ticket nobody has written in yet has nothing to count. */}
          {ticket.message_count > 0 ? (
            <>
              <span aria-hidden>·</span>
              <span className="truncate">
                {ticket.message_count} {ticket.message_count === 1 ? "message" : "messages"}
              </span>
            </>
          ) : null}
        </span>
      </span>
      {unread ? (
        // `status-red` under `surface` text: white on the deep red in light, dark on the
        // lifted red in dark — AA in both, where white on `destructive` was 3.8:1.
        <span
          className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-status-red px-1.5 text-[11px] font-semibold text-surface"
          aria-label={`${unreadCount} unread`}
        >
          {formatUnreadCount(unreadCount)}
        </span>
      ) : (
        <IconChevronRight className={supportRowChevronClass} aria-hidden />
      )}
    </button>
  );
}

/** The row's placeholder while the list loads. */
export function SupportTicketRowSkeleton() {
  return (
    <div className="flex items-center gap-3 px-2 py-2.5">
      <Skeleton className="size-9 rounded-full" />
      <div className="flex-1 space-y-1.5">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-3 w-3/4" />
      </div>
    </div>
  );
}
