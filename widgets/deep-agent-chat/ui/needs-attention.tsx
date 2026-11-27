"use client";

/**
 * The "Needs attention" card of the new-thread screen (Figma 4973:71840, BAC-451):
 * the agent's inbox — everything in the company that wants a person to look at it,
 * severity first. A row is a title, the subject in words and how long ago it
 * happened, tinted by severity; tapping it sends the row's `prompt` as the first
 * message of a new chat, where the agent lays the situation out (v1 — later the
 * agent will also act on it, behind a confirmation). Not drawn while the list is
 * loading or empty: the screen simply has no card then — it sits in the room under
 * the composer (`NewChatHero`), so arriving late moves nothing above it.
 *
 * The feed spans the chat's companies (its cache is keyed by the chat's scope key):
 * under several each row names its company — "Organization" for an organization-level
 * row — and a tapped row narrows the chat to that company before its prompt goes out,
 * so the assistant reads where the row is.
 */
import { useId, useState } from "react";

import {
  useDeepAgentScope,
  useDeepAttentionQuery,
  type DeepAttentionItem,
  type DeepAttentionSeverity,
} from "@/features/deep-agent";
import { cn } from "@/shared/lib/cn";
import { IconChevronDown } from "@/shared/ui/icons";

import { attentionSubtitle } from "../lib/attention-subtitle";
import { shortTimeAgo } from "../lib/short-time-ago";
import { RiseIn } from "./rise-in";

/** The time's colour says how urgent the row is (the design shows the critical red). */
const SEVERITY_CLASS: Record<DeepAttentionSeverity, string> = {
  critical: "text-accent-red",
  warning: "text-accent-orange",
  info: "text-label-secondary",
};

/** Rows visible before the list scrolls (Figma: 138px for three and a bit). */
const LIST_MAX_HEIGHT = "max-h-[138px]";

export function NeedsAttention({
  onPick,
  collapsible = false,
  defaultCollapsed = false,
  className,
}: {
  /** Sends the row's prompt as a new chat's first message, in the row's company when it has one. */
  onPick: (prompt: string, companyUuid: string | null) => void;
  /**
   * The panel's card: its header folds the list away. The floating window starts
   * folded (`defaultCollapsed`) — it is short, and the count in the header already
   * says there is something to look at.
   */
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  className?: string;
}) {
  const [collapsed, setCollapsed] = useState(collapsible && defaultCollapsed);
  const listId = useId();
  const { data } = useDeepAttentionQuery();
  // Several companies in the chat: each row says whose it is.
  const { singleCompanyUuid, companies } = useDeepAgentScope();
  const showCompany = companies !== undefined && singleCompanyUuid === null;
  if (!data || data.meta.total === 0) return null;
  const total = data.meta.total;

  return (
    // Rises in under the starter chips (`RiseIn` in the composer, a beat earlier) —
    // also when the list arrives after the screen did.
    <RiseIn delay={0.2}>
      <section
        aria-label="Needs attention"
        className={cn(
          "flex flex-col gap-2 rounded-[14px] border border-line bg-surface px-3 py-2",
          className,
        )}
      >
        <header className="flex items-center gap-2">
          <h2 className="text-sm/[18px] font-medium text-label">Needs attention</h2>
          <span
            aria-label={`${total} items`}
            className="flex h-4 min-w-4 items-center justify-center rounded-full bg-surface-tertiary px-1 text-[8px]/3 font-medium text-accent-red"
          >
            {total > 99 ? "99+" : total}
          </span>
          {collapsible && (
            <button
              type="button"
              aria-expanded={!collapsed}
              aria-controls={listId}
              aria-label={collapsed ? "Show the list" : "Hide the list"}
              onClick={() => setCollapsed((value) => !value)}
              // The whole header row is the target; the chevron is what shows.
              className="-my-2 -mr-3 ml-auto flex h-[34px] flex-1 cursor-pointer items-center justify-end pr-3 text-label-secondary"
            >
              <IconChevronDown
                className={cn("size-4 transition-transform", !collapsed && "rotate-180")}
              />
            </button>
          )}
        </header>
        {!collapsed && (
          <ul
            id={listId}
            className={cn("flex flex-col gap-1 overflow-y-auto rounded-xl", LIST_MAX_HEIGHT)}
          >
            {data.items.map((item) => (
              <li key={item.uuid} className="shrink-0">
                <AttentionRow item={item} showCompany={showCompany} onPick={onPick} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </RiseIn>
  );
}

function AttentionRow({
  item,
  showCompany,
  onPick,
}: {
  item: DeepAttentionItem;
  showCompany: boolean;
  onPick: (prompt: string, companyUuid: string | null) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(item.prompt, item.company?.uuid ?? null)}
      className="flex w-full items-end justify-between gap-3 rounded-xl bg-surface-card px-3 py-2 text-left transition-colors hover:bg-surface-tertiary focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm/5 font-medium text-label">{item.title}</span>
        <span className="truncate text-xs/5 text-label-secondary">
          {attentionSubtitle(item, showCompany)}
        </span>
      </span>
      <time
        dateTime={item.occurred_at}
        className={cn(
          "shrink-0 text-xs/5 font-medium whitespace-nowrap",
          SEVERITY_CLASS[item.severity],
        )}
      >
        {shortTimeAgo(item.occurred_at)}
      </time>
    </button>
  );
}
