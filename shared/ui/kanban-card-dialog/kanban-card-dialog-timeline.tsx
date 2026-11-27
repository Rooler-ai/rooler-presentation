"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";

import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";

import { CompactErrorFallback } from "../error-boundary";
import { IconSend01 } from "../icons";
import { PillTabs, type PillTabItem } from "../pill-tabs";

/** One entry of the Comments / Activity card, worded by its caller. */
export interface KanbanCardDialogEntry {
  /** Unique within the list. */
  id: string;
  /** Who wrote or did it ("System" for the app itself). */
  actor: string;
  text: string;
  /** When, already formatted. */
  when: string;
}

/**
 * Splits a card's timeline in the card's two tabs, each in the order given:
 * the comments, and everything else (the activity).
 */
export const splitKanbanCardTimeline = <E,>(
  entries: readonly E[] | undefined,
  isComment: (entry: E) => boolean,
): { comments: E[]; activity: E[] } => {
  const comments: E[] = [];
  const activity: E[] = [];
  for (const entry of entries ?? []) (isComment(entry) ? comments : activity).push(entry);
  return { comments, activity };
};

/* One entry of a tab (Figma 5152:81030): who, and under it what they wrote or
   did; when, at the far end of the line. A dashed rule parts it from the one
   above. */
function Entry({ entry }: { entry: KanbanCardDialogEntry }) {
  return (
    <li className="flex items-start justify-between gap-4 border-t border-dashed border-line pt-2 first:border-t-0 first:pt-0">
      <div className="flex min-w-0 flex-col">
        <p className="truncate text-sm/5 font-medium text-label">{entry.actor}</p>
        <p className="text-xs/4 font-medium wrap-break-word whitespace-pre-wrap text-label-secondary">
          {entry.text}
        </p>
      </div>
      <p className="shrink-0 text-xs/4 font-medium whitespace-nowrap text-label-tertiary">
        {entry.when}
      </p>
    </li>
  );
}

export interface KanbanCardDialogCommentBoxProps {
  /** Posts a comment (trimmed, never empty); call `clear` once it is saved. */
  onSubmit: (content: string, clear: () => void) => void;
  pending: boolean;
  /** The API's limit on one comment. */
  maxLength?: number;
  placeholder?: string;
}

/** The comment field pinned at the Comments tab's foot: Enter sends, Shift+Enter breaks the line. */
export function KanbanCardDialogCommentBox({
  onSubmit,
  pending,
  maxLength = 5000,
  placeholder = "Comment",
}: KanbanCardDialogCommentBoxProps) {
  const [text, setText] = useState("");
  const content = text.trim();
  const canSend = content !== "" && !pending;

  const send = () => {
    if (!canSend) return;
    onSubmit(content, () => setText(""));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  };

  return (
    <div className="flex items-end gap-2">
      <Textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        maxLength={maxLength}
        aria-label="Comment"
        placeholder={placeholder}
        className="field-sizing-content max-h-40 min-h-9 resize-none rounded-xl border-line bg-surface-secondary px-2 py-1.75 text-sm/5 font-medium text-label shadow-none placeholder:text-label-tertiary"
      />
      <button
        type="button"
        onClick={send}
        disabled={!canSend}
        aria-label="Post comment"
        className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-primary text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-primary-disabled"
      >
        {pending ? <Spinner className="size-4" /> : <IconSend01 className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

type TimelineTab = "comments" | "activity";

export interface KanbanCardDialogTimelineProps {
  comments: readonly KanbanCardDialogEntry[];
  activity: readonly KanbanCardDialogEntry[];
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  /** Pinned at the Comments tab's foot — a `KanbanCardDialogCommentBox`; omitted → read only. */
  commentBox?: ReactNode;
  /** A muted line under the list, e.g. "Showing only the latest 50 entries". */
  footnote?: ReactNode;
}

/**
 * The card under the dialog's text block (Figma 5143:81001), in two tabs:
 * **Comments** — what people wrote, with the box that adds one pinned to the
 * card's foot; **Activity** — what happened to it. A tab's count is of what is
 * loaded. It fills what the main column has left (280px at the least) and its
 * list scrolls inside it, so the box stays in view however long the list is.
 */
export function KanbanCardDialogTimeline({
  comments,
  activity,
  isPending,
  isError,
  onRetry,
  commentBox,
  footnote,
}: KanbanCardDialogTimelineProps) {
  const [tab, setTab] = useState<TimelineTab>("comments");
  const shown = tab === "comments" ? comments : activity;

  const tabs: PillTabItem<TimelineTab>[] = [
    { value: "comments", label: "Comments", count: comments.length },
    { value: "activity", label: "Activity", count: activity.length },
  ];

  return (
    <section className="flex min-h-[280px] flex-1 flex-col gap-2 rounded-2xl border border-line bg-surface p-3">
      <PillTabs
        items={tabs}
        value={tab}
        onChange={setTab}
        itemClassName="w-[120px]"
        ariaLabel="Comments and activity"
        className="self-start"
      />
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        {isPending ? (
          <div className="flex justify-center py-4">
            <Spinner className="size-5 text-label-tertiary" />
          </div>
        ) : isError ? (
          <CompactErrorFallback
            message={
              tab === "comments" ? "Could not load the comments." : "Could not load the activity."
            }
            onRetry={onRetry}
          />
        ) : shown.length === 0 ? (
          <p className="text-sm font-medium text-label-tertiary">
            {tab === "comments" ? "No comments yet" : "Nothing has happened yet"}
          </p>
        ) : (
          <ol className="flex flex-col gap-2">
            {shown.map((entry) => (
              <Entry key={entry.id} entry={entry} />
            ))}
          </ol>
        )}
        {footnote ? <p className="text-xs font-medium text-label-tertiary">{footnote}</p> : null}
      </div>
      {tab === "comments" ? commentBox : null}
    </section>
  );
}
