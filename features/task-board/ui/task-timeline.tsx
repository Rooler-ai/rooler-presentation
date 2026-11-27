"use client";

import { useMemo } from "react";

import type { TaskTimelineEntry } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  KanbanCardDialogCommentBox,
  KanbanCardDialogTimeline,
  splitKanbanCardTimeline,
  type KanbanCardDialogEntry,
} from "@/shared/ui/kanban-card-dialog";

import { useAddTaskCommentMutation, useTaskTimelineQuery } from "../hooks";
import { formatTaskDateTime } from "@/shared/lib/format";

/** The Notes API's limit on one note. */
const MAX_COMMENT_LENGTH = 5000;

const toEntry = (entry: TaskTimelineEntry): KanbanCardDialogEntry => ({
  id: `${entry.kind}-${entry.uuid}`,
  actor: entry.actor?.full_name?.trim() || "System",
  text: entry.text,
  when: formatTaskDateTime(entry.created_at),
});

function CommentBox({ taskUuid }: { taskUuid: string }) {
  const addComment = useAddTaskCommentMutation(taskUuid);
  return (
    <KanbanCardDialogCommentBox
      maxLength={MAX_COMMENT_LENGTH}
      pending={addComment.isPending}
      onSubmit={(content, clear) => addComment.mutate(content, { onSuccess: clear })}
    />
  );
}

export interface TaskTimelineProps {
  taskUuid: string;
}

/**
 * The card's Comments / Activity (the shared `KanbanCardDialogTimeline`).
 * **Comments** — what people wrote on the card, newest first, with the box that
 * adds one (with `note:create`). **Activity** — what happened to it: created,
 * moved, sent to a department (the backend's own line, "Sent to …"), archived. Both come from one read of the card's timeline
 * (the API's latest 50 entries), split by kind.
 */
export function TaskTimeline({ taskUuid }: TaskTimelineProps) {
  // A comment is a note on the Notes API (`owner_type: "tasks"`), so that is the
  // permission it takes — anyone who can see the card and write notes may comment.
  const canComment = useCan(PERMISSIONS.NOTE_CREATE);
  const timelineQuery = useTaskTimelineQuery(taskUuid);

  const entries = timelineQuery.data?.items;
  const { comments, activity } = useMemo(() => {
    const split = splitKanbanCardTimeline(entries, (entry) => entry.kind === "comment");
    return { comments: split.comments.map(toEntry), activity: split.activity.map(toEntry) };
  }, [entries]);

  return (
    <KanbanCardDialogTimeline
      comments={comments}
      activity={activity}
      isPending={timelineQuery.isPending}
      isError={timelineQuery.isError}
      onRetry={() => void timelineQuery.refetch()}
      footnote={
        timelineQuery.data?.has_more ? "Showing only the latest 50 entries of the card" : null
      }
      commentBox={canComment ? <CommentBox taskUuid={taskUuid} /> : null}
    />
  );
}
