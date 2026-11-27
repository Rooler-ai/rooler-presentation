"use client";

import { useMemo } from "react";

import type { HistoryEntry } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { showApiErrorToast } from "@/shared/ui";
import {
  KanbanCardDialogCommentBox,
  KanbanCardDialogTimeline,
  splitKanbanCardTimeline,
  type KanbanCardDialogEntry,
} from "@/shared/ui/kanban-card-dialog";

import { useAddComplianceComment } from "../hooks/use-compliance-mutations";
import { useComplianceItemHistory } from "../hooks/use-compliance-queries";
import { complianceWhen } from "../lib/board";

/** The Notes API's limit on one note. */
const MAX_COMMENT_LENGTH = 5000;

const toEntries = (entries: HistoryEntry[], kind: string, now: Date): KanbanCardDialogEntry[] =>
  entries.map((entry, index) => ({
    id: `${kind}-${entry.at}-${entry.note_uuid ?? entry.event_type ?? ""}-${index}`,
    actor: entry.by?.name?.trim() || "System",
    text: entry.text,
    when: complianceWhen(entry.at, now),
  }));

function CommentBox({ itemUuid }: { itemUuid: string }) {
  const addComment = useAddComplianceComment();
  return (
    <KanbanCardDialogCommentBox
      maxLength={MAX_COMMENT_LENGTH}
      placeholder="Comment — only your team sees it"
      pending={addComment.isPending}
      onSubmit={(content, clear) =>
        addComment.mutate(
          { itemUuid, content },
          {
            onSuccess: clear,
            onError: (error) => showApiErrorToast(error, "Couldn't add the comment."),
          },
        )
      }
    />
  );
}

/**
 * An item's Comments / Activity in its dialog (the shared
 * `KanbanCardDialogTimeline`): the team's comments (core notes, `owner_type:
 * "compliance_items"`) with the box that adds one (`note:create`), and the
 * backend's events — newest first as sent. Read only while the dialog is open.
 */
export function ComplianceItemTimeline({ itemUuid }: { itemUuid: string }) {
  const history = useComplianceItemHistory(itemUuid, true);
  const canComment = useCan(PERMISSIONS.NOTE_CREATE);

  const { comments, activity } = useMemo(() => {
    const now = new Date();
    const split = splitKanbanCardTimeline(history.data, (entry) => entry.kind === "comment");
    return {
      comments: toEntries(split.comments, "comment", now),
      activity: toEntries(split.activity, "event", now),
    };
  }, [history.data]);

  return (
    <KanbanCardDialogTimeline
      comments={comments}
      activity={activity}
      isPending={history.isPending}
      isError={history.isError}
      onRetry={() => void history.refetch()}
      commentBox={canComment ? <CommentBox itemUuid={itemUuid} /> : null}
    />
  );
}
