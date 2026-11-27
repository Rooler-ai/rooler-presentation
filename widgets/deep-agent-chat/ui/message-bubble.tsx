"use client";

/**
 * One persisted message, branch-aware. `sibling_count` on the message itself
 * (shipped by the backend) is
 * what makes "show the branch switcher plainly, no extra click" NOT an N+1:
 * it's already in the `/messages/history` payload, so most messages (never
 * edited/regenerated, `sibling_count` 1 or absent) skip the `/siblings` call
 * entirely. Only once we already know from that count that there IS more
 * than one version does `useDeepSiblingsQuery` actually fire — for that one
 * message, immediately on render (still no manual reveal step), to get the
 * ordered list `MessageBranchContent` needs mounted (it toggles visibility,
 * it doesn't fetch) and to compute position for `defaultBranch`.
 *
 * Picking a different branch calls `select-branch` (moves the conversation's
 * active leaf) and invalidates `history` — everything AFTER this position
 * in the thread re-renders from the new branch once that refetch lands.
 *
 * Structure follows the installed Message's own reference example
 * (.agents/skills/ai-elements/scripts/message.tsx): attachments sit OUTSIDE
 * `MessageContent` (plain thumbnails, not inside the text bubble), and
 * `MessageToolbar` — not a hand-rolled flex row — pairs the branch selector
 * with actions in the branching case. One thing the reference doesn't need
 * to handle: `Message`'s root is `flex-col`, so a right-aligned user bubble
 * (`MessageContent`'s own `ml-auto`) does NOT pull sibling flex items
 * (`MessageActions`, the attachments grid) along with it — each needs its
 * own `self-end` or they sit at the far left under a right-aligned bubble.
 *
 * `isLast` (the conversation's most recent message, and only when nothing's
 * actively streaming below it) skips the hover-gate — every earlier message
 * still only shows its actions on hover.
 */
import * as React from "react";
import {
  Message,
  MessageContent,
  MessageResponse,
  MessageBranch,
  MessageBranchContent,
  MessageBranchSelector,
  MessageBranchPrevious,
  MessageBranchNext,
  MessageBranchPage,
  MessageActions,
  MessageAction,
  MessageToolbar,
} from "@/shared/ui/components/ai-elements/message";
import { Shimmer } from "@/shared/ui/components/ai-elements/shimmer";
import { Button } from "@/shared/ui/components/button";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showErrorToast } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";
import { IconCopy06, IconEdit02, IconInfoCircle, IconRefreshCw } from "@/shared/ui/icons";
import {
  useDeepConversationRuns,
  useDeepSiblingsQuery,
  useSelectDeepBranchMutation,
  useEditDeepMessageMutation,
  useRegenerateDeepMessageMutation,
  extractRenderUiArtifacts,
  type DeepMessageRead,
} from "@/features/deep-agent";
import { fromDeepAttachment } from "../lib/bubble-attachment";
import type { ReplyBlock } from "../lib/merge-reply-steps";
import { messageTimeLabel } from "../lib/message-time";
import { persistedToolCallStatus, type PersistedToolCall } from "../lib/persisted-tool-calls";
import { ToolCallCard, ToolCallSection } from "./tool-call-card";
import { ToolCallsGroup } from "./tool-calls-group";
import { cleanToolResult } from "../lib/strip-untrusted-markers";
import { toolCardName } from "../lib/connected-app-tool";
import { latestTodos, WRITE_TODOS_TOOL } from "../lib/todos";
import { TodoList } from "./todo-list";
import { ArtifactCard } from "./artifact-card";
import { BubbleAttachments } from "./bubble-attachments";
import { UserMessageText } from "./user-message-text";

interface MessageBubbleProps {
  conversationUuid: string;
  message: DeepMessageRead;
  /**
   * The saved row the branch switcher keys on when it is not `message.uuid` — a folded
   * reply's step that has alternates (`mergeReplySteps`).
   */
  branchUuid?: string;
  /**
   * A folded reply's texts and generated views in the order the agent produced them
   * (`mergeReplySteps`); without it the message's own `content` and views are drawn.
   */
  blocks?: ReplyBlock[];
  isLast?: boolean;
  /** An assistant message's tool calls with their results (`pairPersistedToolCalls`). */
  toolCalls?: PersistedToolCall[];
  /** The raw result under each card's parameters — debug mode; the design shows parameters only. */
  showToolResults?: boolean;
  className?: string;
}

/** Grid of thumbnails for a persisted message's attachments — no remove button, these are already sent. */
/** The user's bubble (Figma 4661:90220): card background, hairline border, 20px radius. */
export const USER_BUBBLE =
  "group-[.is-user]:rounded-[20px] group-[.is-user]:border group-[.is-user]:border-line group-[.is-user]:bg-surface-card group-[.is-user]:px-4 group-[.is-user]:py-2 group-[.is-user]:font-medium group-[.is-user]:text-label";

/** A message action: a 26px hit area around a 16px glyph (Figma 4661:90485). */
const ACTION_BUTTON = "size-[26px] rounded-md text-label-secondary hover:text-label";
/** The 20px Untitled UI glyphs drawn at 16px keep Figma's 1.5px line. */
const ACTION_ICON = "size-4 [&_path]:[stroke-width:1.875]";

export function MessageBubble({
  conversationUuid,
  message,
  branchUuid = message.uuid,
  blocks,
  isLast = false,
  toolCalls: allToolCalls = [],
  showToolResults = false,
  className,
}: MessageBubbleProps) {
  // The task list is its own checklist, not a tool card.
  const todos = latestTodos(allToolCalls);
  const toolCalls = allToolCalls.filter((call) => call.name !== WRITE_TODOS_TOOL);
  const [isEditing, setIsEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(message.content ?? "");

  const mayHaveAlternates = (message.sibling_count ?? 1) > 1;
  const siblingsQuery = useDeepSiblingsQuery(conversationUuid, branchUuid, mayHaveAlternates);
  const selectBranch = useSelectDeepBranchMutation(conversationUuid);
  const editMessage = useEditDeepMessageMutation(conversationUuid);
  const regenerateMessage = useRegenerateDeepMessageMutation(conversationUuid);
  const { expectRun, activeRunBuffers } = useDeepConversationRuns(conversationUuid);
  // While a reply is being written the thread is still moving — a regenerate then
  // would fork under a run that is not finished, the way the composer never sends
  // mid-reply (it queues). The button waits, like the send button does.
  const isReplyRunning = activeRunBuffers.length > 0;
  const canChat = useCan(PERMISSIONS.AI_CHAT);

  // A tool's result is shown inside its call's card on the assistant message.
  if (message.role === "tool") return null;

  const from = message.role === "assistant" ? "assistant" : "user";
  const renderUiArtifacts =
    from === "assistant" ? extractRenderUiArtifacts(message.tool_calls) : [];
  // Alternates of THIS message only — an edit or a regenerate. A message written while
  // a reply was still running used to fork the thread, leaving an assistant reply as a
  // "sibling" of the user's message; switching to it drew the reply as the user's
  // bubble and reshuffled the thread. Such a pair is not a branch the user made.
  const siblings = (siblingsQuery.data ?? []).filter((sibling) => sibling.role === message.role);
  const hasAlternates = siblings.length > 1;
  const defaultBranch = hasAlternates
    ? Math.max(
        0,
        siblings.findIndex((sibling) => sibling.uuid === branchUuid),
      )
    : 0;

  const handleBranchChange = (index: number) => {
    const target = siblings[index];
    if (!target || target.uuid === branchUuid) return;
    selectBranch.mutate(target.uuid, {
      onError: () => showErrorToast("Couldn't switch branch — please try again."),
    });
  };

  const handleCopy = () => {
    void navigator.clipboard.writeText(message.content ?? "");
  };

  const handleSaveEdit = () => {
    const content = draft.trim();
    if (!content || content === message.content) {
      setIsEditing(false);
      return;
    }
    editMessage.mutate(
      { messageUuid: message.uuid, data: { content } },
      {
        onSuccess: () => setIsEditing(false),
        onError: () => showErrorToast("Couldn't save the edit — please try again."),
      },
    );
  };

  const handleRegenerate = () => {
    regenerateMessage.mutate(message.uuid, {
      // This reply has left the thread (the mutation took it out of the cache); the
      // new one streams into its place from the first token, and its completion
      // reads the history back — that read brings the "1 of 2" switcher.
      onSuccess: (result) =>
        expectRun(result.run_uuid, result.conversation_uuid, { refetchOnComplete: true }),
      onError: () => showErrorToast("Couldn't regenerate — please try again."),
    });
  };

  const body = isEditing ? (
    // Edit only ever appears on a user message, which already sits inside
    // MessageContent's own bubble background — no extra border/bg here, or
    // it double-boxes.
    <div className="flex w-80 max-w-full flex-col gap-2">
      <Textarea
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        className="min-h-24 resize-none bg-surface"
        autoFocus
      />
      <div className="flex items-center justify-between gap-2">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="About editing"
                className="text-label-tertiary hover:text-label"
              >
                <IconInfoCircle className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-56 text-xs">
              Making changes creates a new branch in the conversation.
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <div className="flex items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setIsEditing(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={editMessage.isPending || !draft.trim()}
            onClick={handleSaveEdit}
          >
            {editMessage.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </div>
  ) : from === "user" ? (
    <UserMessageText>{message.content ?? ""}</UserMessageText>
  ) : (
    <MessageResponse>{message.content ?? ""}</MessageResponse>
  );

  /**
   * `alignSelf` only makes sense standalone, inside `Message`'s flex-COLUMN
   * layout (a right-aligned user bubble doesn't pull sibling flex items
   * along with it — `self-end` is what does). Inside `MessageToolbar` (the
   * branching case) it's a flex-ROW item instead, where `self-end` would
   * misapply to the CROSS axis (vertical) — that layout's already correctly
   * spaced by `MessageToolbar`'s own `justify-between`, so pass `false` there.
   */
  const time = messageTimeLabel(message.created_at);
  // A step that only called tools has nothing to copy or time — its cards say it all.
  const hasText = Boolean(message.content?.trim());
  const renderActions = (alignSelf: boolean) =>
    !isEditing &&
    (from === "user" || hasText) && (
      // Figma 4661:90485: 16px glyphs 10px apart, then the time. Each button is a
      // 26px hit area around its glyph, pulled in by its 5px inset at the row's edges.
      <MessageActions
        className={cn(
          "gap-0",
          !isLast &&
            "opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100",
          alignSelf && from === "user" && "self-end",
          from === "user" ? "-mr-[5px]" : "-ml-[5px]",
        )}
      >
        <MessageAction tooltip="Copy" label="Copy" onClick={handleCopy} className={ACTION_BUTTON}>
          <IconCopy06 className={ACTION_ICON} />
        </MessageAction>
        {from === "user" && canChat && (
          <MessageAction
            tooltip="Edit"
            label="Edit"
            onClick={() => setIsEditing(true)}
            className={ACTION_BUTTON}
          >
            <IconEdit02 className="size-3.5" />
          </MessageAction>
        )}
        {from === "assistant" && canChat && (
          <MessageAction
            tooltip="Regenerate"
            label="Regenerate"
            disabled={regenerateMessage.isPending || isReplyRunning}
            onClick={handleRegenerate}
            className={ACTION_BUTTON}
          >
            <IconRefreshCw className={ACTION_ICON} />
          </MessageAction>
        )}
        {time && (
          <time
            dateTime={message.created_at}
            className="px-[5px] text-xs/4 font-medium whitespace-nowrap text-label-secondary"
          >
            {time}
          </time>
        )}
      </MessageActions>
    );

  // Attachments, the folded tool calls, the generated views and the text — the same in
  // the plain layout and as the current version inside the branch switcher.
  const bubbleBody = (
    <>
      <BubbleAttachments
        attachments={(message.attachments ?? []).map(fromDeepAttachment)}
        align={from === "user" ? "end" : "start"}
      />
      {/* The reply's tool calls, folded into one line above its text (all of a reply's
          calls sit on its one bubble — see `mergeReplySteps`). A files-only message has
          no text bubble. */}
      {todos && <TodoList todos={todos} />}
      {toolCalls.length > 0 && (
        <ToolCallsGroup count={toolCalls.length}>
          {toolCalls.map((call) => (
            <ToolCallCard
              key={call.key}
              name={toolCardName(call.name, call.args)}
              status={persistedToolCallStatus(call)}
            >
              <ToolCallSection label="Parameters" value={call.args} />
              {showToolResults && call.result !== undefined && (
                <ToolCallSection label="Result" value={cleanToolResult(call.result)} wrap />
              )}
            </ToolCallCard>
          ))}
        </ToolCallsGroup>
      )}
      {blocks && !isEditing ? (
        // Each saved row's text, then the views that row generated — a card stays under
        // the sentence that introduced it, as the agent wrote it.
        blocks.map((block, index) => {
          const artifacts = extractRenderUiArtifacts(block.toolCalls);
          return (
            <React.Fragment key={`${message.uuid}-block-${index}`}>
              {block.text && (
                <MessageContent className={USER_BUBBLE} data-message-bubble="">
                  {from === "user" ? (
                    <UserMessageText>{block.text}</UserMessageText>
                  ) : (
                    <MessageResponse>{block.text}</MessageResponse>
                  )}
                </MessageContent>
              )}
              {artifacts.map((artifact, artifactIndex) => (
                <ArtifactCard
                  key={`${message.uuid}-block-${index}-artifact-${artifactIndex}`}
                  artifact={artifact}
                />
              ))}
            </React.Fragment>
          );
        })
      ) : (
        <>
          {(isEditing || message.content) && (
            <MessageContent className={USER_BUBBLE} data-message-bubble="">
              {body}
            </MessageContent>
          )}
          {renderUiArtifacts.map((artifact, index) => (
            <ArtifactCard key={`${message.uuid}-artifact-${index}`} artifact={artifact} />
          ))}
        </>
      )}
    </>
  );

  if (hasAlternates) {
    return (
      // MessageBranch's own root isn't part of a Message's `group` (each
      // sibling gets its own), so this wraps a group here for the same
      // hover-reveal on the actions row below. Only the current version is drawn in
      // full — a sibling is one saved row, not the whole reply it starts; picking it
      // moves the active branch and the thread re-reads, so until then it shimmers.
      <div className={cn("group", className)}>
        <MessageBranch defaultBranch={defaultBranch} onBranchChange={handleBranchChange}>
          <MessageBranchContent>
            {siblings.map((sibling) => (
              <Message from={from} key={sibling.uuid}>
                {sibling.uuid === branchUuid ? bubbleBody : <Shimmer>Switching version…</Shimmer>}
              </Message>
            ))}
          </MessageBranchContent>
          <MessageToolbar>
            <MessageBranchSelector>
              <MessageBranchPrevious />
              <MessageBranchPage />
              <MessageBranchNext />
            </MessageBranchSelector>
            {renderActions(false)}
          </MessageToolbar>
        </MessageBranch>
      </div>
    );
  }

  return (
    <Message from={from} className={className}>
      {bubbleBody}
      {renderActions(true)}
    </Message>
  );
}
