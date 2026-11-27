"use client";

/**
 * The member's conversations (Figma 4708:94006) — one list for both surfaces:
 * the side panel shows it inside the switcher popover, the page as its history
 * sidebar. On top: "New chat" (when the host passes `onNewChat`) and a search
 * box that filters by title (the API's `search`). Pinned conversations come
 * first (the backend orders them) and keep an unpin glyph; hovering a row shows
 * "…", which opens its menu — pin/unpin, delete, and when it was last active.
 * A title too long for the row fades out instead of ending in an ellipsis.
 * Under several companies in the chat each row also names its company (the list
 * follows the chat's pill: narrowing it hides the others' threads).
 */
import * as React from "react";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { useDebouncedValue } from "@/shared/hooks";
import { format, isToday } from "date-fns";
import { ConfirmDialog, showApiErrorToast, showErrorToast } from "@/shared/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import {
  IconDotsHorizontal,
  IconPin02,
  IconPinOff02,
  IconPlus,
  IconTrash01,
  IconEdit02,
} from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";
import { parseApiTimestamp } from "../lib/message-time";
import {
  useDeepAgentScope,
  useDeepConversationsQuery,
  useDeleteDeepConversationMutation,
  useUpdateDeepConversationMutation,
  type DeepConversationRead,
} from "@/features/deep-agent";

export const CONVERSATION_TITLE_FALLBACK = "New conversation";

const CONVERSATIONS_PARAMS = { sort: "last_message_at:desc", limit: 50 } as const;

/** "20:00:40" today, "Sep 24, 20:00" before — when the conversation was last active. */
function lastActiveLabel(conversation: DeepConversationRead): string | null {
  const date = parseApiTimestamp(conversation.last_message_at ?? conversation.updated_at);
  if (!date) return null;
  return isToday(date) ? format(date, "HH:mm:ss") : format(date, "MMM d, HH:mm");
}

/**
 * A title that fades out over its last 47px only when it does not fit —
 * a title that fits stays crisp to its last letter.
 */
function FadingTitle({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [overflows, setOverflows] = React.useState(false);
  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setOverflows(element.scrollWidth > element.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [children]);
  return (
    <span
      ref={ref}
      className={cn(
        "min-w-0 flex-1 overflow-hidden whitespace-nowrap text-sm/5 font-medium text-label",
        overflows && "[mask-image:linear-gradient(to_right,black_calc(100%-47px),transparent)]",
      )}
    >
      {children}
    </span>
  );
}

/** Longest title we send; the row fades a long title out anyway. */
const TITLE_MAX_LENGTH = 200;

/**
 * The row's title as an inline text field (the "Rename" action): it opens
 * holding the current title with the caret at its end (edit it, or clear it
 * and type a new one); Enter or leaving the field saves, Escape cancels. Clicks
 * and keys stay in the field — the row underneath must not open the chat.
 */
function RenameInput({
  initial,
  onCommit,
  onCancel,
}: {
  initial: string;
  onCommit: (title: string) => void;
  onCancel: () => void;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  // Enter and Escape end the edit before the blur that follows them.
  const done = React.useRef(false);
  React.useEffect(() => {
    const input = ref.current;
    if (!input) return;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }, []);
  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    if (save) onCommit(ref.current?.value ?? initial);
    else onCancel();
  };
  return (
    <input
      ref={ref}
      defaultValue={initial}
      maxLength={TITLE_MAX_LENGTH}
      aria-label="Conversation title"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") {
          event.preventDefault();
          finish(true);
        } else if (event.key === "Escape") {
          event.preventDefault();
          finish(false);
        }
      }}
      onBlur={() => finish(true)}
      className="-mx-1 h-5 min-w-0 flex-1 rounded-[4px] bg-surface px-1 text-sm/5 font-medium text-label outline-none ring-1 ring-line"
    />
  );
}

interface ConversationListProps {
  activeConversationUuid: string | null;
  /** Shows the "New chat" button on top (the page's history sidebar). */
  onNewChat?: () => void;
  /** A conversation was picked — or `null` when the active one was deleted. */
  onSelect: (conversationUuid: string | null) => void;
  className?: string;
}

export function ConversationList({
  activeConversationUuid,
  onNewChat,
  onSelect,
  className,
}: ConversationListProps) {
  const [query, setQuery] = React.useState("");
  const search = useDebouncedValue(query.trim(), 250);
  const [pendingDelete, setPendingDelete] = React.useState<DeepConversationRead | null>(null);
  // The row whose "…" menu is open keeps its hover look while the pointer is on the menu.
  const [menuFor, setMenuFor] = React.useState<string | null>(null);
  // The row being renamed inline, and the titles just saved — shown until the
  // list refetch brings them, so the old title does not flash back.
  const [renaming, setRenaming] = React.useState<string | null>(null);
  const [savedTitles, setSavedTitles] = React.useState<Record<string, string>>({});
  const { data, isLoading } = useDeepConversationsQuery(
    search ? { ...CONVERSATIONS_PARAMS, search } : CONVERSATIONS_PARAMS,
  );
  const deleteMutation = useDeleteDeepConversationMutation();
  const updateMutation = useUpdateDeepConversationMutation();
  const conversations = React.useMemo(() => data?.items ?? [], [data]);
  // One company in the chat (picked, or the org's only one): naming it on every row says nothing.
  const showCompany = useDeepAgentScope().singleCompanyUuid === null;

  const handleDelete = () => {
    if (!pendingDelete) return;
    deleteMutation.mutate(pendingDelete.uuid, {
      onSuccess: () => {
        if (pendingDelete.uuid === activeConversationUuid) onSelect(null);
        setPendingDelete(null);
      },
    });
  };

  React.useEffect(() => {
    setSavedTitles((current) => {
      const pending = Object.entries(current).filter(
        ([uuid, title]) => conversations.find((item) => item.uuid === uuid)?.title !== title,
      );
      return pending.length === Object.keys(current).length ? current : Object.fromEntries(pending);
    });
  }, [conversations]);

  const rename = (conversation: DeepConversationRead, raw: string) => {
    setRenaming(null);
    const title = raw.trim();
    // An empty or unchanged title is no rename — keep what is there.
    if (!title || title === conversation.title) return;
    setSavedTitles((current) => ({ ...current, [conversation.uuid]: title }));
    updateMutation.mutate(
      { uuid: conversation.uuid, data: { title } },
      {
        onError: (error) => {
          setSavedTitles(({ [conversation.uuid]: _dropped, ...rest }) => rest);
          showApiErrorToast(error, "Couldn't rename the conversation.");
        },
      },
    );
  };

  const togglePin = (conversation: DeepConversationRead) => {
    updateMutation.mutate(
      { uuid: conversation.uuid, data: { pinned: !conversation.is_pinned } },
      {
        onError: () =>
          showErrorToast(
            conversation.is_pinned
              ? "Couldn't unpin the conversation."
              : "Couldn't pin the conversation.",
          ),
      },
    );
  };

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex shrink-0 flex-col gap-2 p-3">
        {onNewChat && (
          <button
            type="button"
            onClick={onNewChat}
            className="flex h-9 w-full items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm/5 font-medium text-label transition-colors hover:bg-surface-secondary"
          >
            <IconPlus className="size-5" />
            New chat
          </button>
        )}
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search..."
          aria-label="Search conversations"
          className="h-9 w-full rounded-[10px] border border-line bg-surface-card px-2 text-xs/[18px] font-medium text-label outline-none placeholder:text-label-secondary focus:border-primary [&::-webkit-search-cancel-button]:hidden"
        />
      </div>

      {isLoading && <div className="px-4 py-2 text-sm/5 text-label-tertiary">Loading…</div>}
      {!isLoading && conversations.length === 0 && (
        <div className="px-4 py-2 text-sm/5 text-label-tertiary">
          {search ? "No conversations match." : "No conversations yet."}
        </div>
      )}

      <div className="scrollbar-hide min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {conversations.map((conversation) => {
          const active = conversation.uuid === activeConversationUuid;
          return (
            <div
              key={conversation.uuid}
              role="button"
              tabIndex={0}
              onClick={() => {
                if (renaming !== conversation.uuid) onSelect(conversation.uuid);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(conversation.uuid);
                }
              }}
              aria-current={active ? "true" : undefined}
              className={cn(
                "group flex cursor-pointer items-center gap-2 rounded-[10px] p-2 outline-none transition-colors hover:bg-surface-card focus-visible:bg-surface-card",
                (active || menuFor === conversation.uuid) && "bg-surface-card",
              )}
            >
              <div className="flex min-w-0 flex-1 flex-col">
                {renaming === conversation.uuid ? (
                  <RenameInput
                    initial={savedTitles[conversation.uuid] ?? conversation.title ?? ""}
                    onCommit={(title) => rename(conversation, title)}
                    onCancel={() => setRenaming(null)}
                  />
                ) : (
                  <FadingTitle>
                    {savedTitles[conversation.uuid] ??
                      (conversation.title || CONVERSATION_TITLE_FALLBACK)}
                  </FadingTitle>
                )}
                {showCompany && (
                  <span className="truncate text-xs/4 text-label-tertiary">
                    {conversation.company.name}
                  </span>
                )}
              </div>
              <Can permission={PERMISSIONS.AI_CHAT}>
                {/* One 16px slot on the right: a pinned row's unpin glyph at rest, the
                    "…" menu trigger under the pointer (Figma) — so nothing shifts. */}
                <span className="relative size-4 shrink-0">
                  {conversation.is_pinned && (
                    <IconPinOff02
                      className={cn(
                        "absolute inset-0 size-4 text-label group-hover:invisible group-has-[:focus-visible]:invisible",
                        menuFor === conversation.uuid && "invisible",
                      )}
                    />
                  )}
                  <DropdownMenu
                    open={menuFor === conversation.uuid}
                    onOpenChange={(open) => setMenuFor(open ? conversation.uuid : null)}
                  >
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label="Conversation actions"
                        onClick={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                        className={cn(
                          "absolute inset-0 flex items-center justify-center text-label outline-none group-hover:visible focus-visible:visible",
                          menuFor === conversation.uuid ? "visible" : "invisible",
                        )}
                      >
                        <IconDotsHorizontal className="size-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      sideOffset={10}
                      onClick={(event) => event.stopPropagation()}
                      // Rename moves focus into the title field; the menu must not pull it
                      // back to its trigger as it closes.
                      onCloseAutoFocus={(event) => {
                        if (renaming === conversation.uuid) event.preventDefault();
                      }}
                      className="min-w-0 rounded-[10px] border-0 bg-surface p-1 shadow-[0_4px_6px_rgb(0_0_0/0.25)]"
                    >
                      <DropdownMenuItem
                        onSelect={() => togglePin(conversation)}
                        className="gap-[7px] rounded-md px-2 py-1.5 text-sm/5 font-medium text-label"
                      >
                        {conversation.is_pinned ? (
                          <IconPinOff02 className="size-4" />
                        ) : (
                          <IconPin02 className="size-4" />
                        )}
                        {conversation.is_pinned ? "Unpin chat" : "Pin chat"}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => setRenaming(conversation.uuid)}
                        className="gap-[7px] rounded-md px-2 py-1.5 text-sm/5 font-medium text-label"
                      >
                        <IconEdit02 className="size-4" />
                        Rename
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => setPendingDelete(conversation)}
                        className="gap-[7px] rounded-md px-2 py-1.5 text-sm/5 font-medium"
                      >
                        <IconTrash01 className="size-4" />
                        Delete
                      </DropdownMenuItem>
                      {lastActiveLabel(conversation) && (
                        <>
                          <DropdownMenuSeparator className="mx-2 my-1 bg-line" />
                          <div className="px-2 pt-0.5 pb-1.5 text-xs/4 font-medium text-label-tertiary">
                            {lastActiveLabel(conversation)}
                          </div>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </span>
              </Can>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(next) => !next && setPendingDelete(null)}
        title="Delete conversation?"
        description={`"${pendingDelete?.title || CONVERSATION_TITLE_FALLBACK}" will be permanently removed.`}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
