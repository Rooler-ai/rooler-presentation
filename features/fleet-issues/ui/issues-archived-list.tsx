"use client";

import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";
import { getApiErrorMessage } from "@/shared/lib/errors";

import { ListView, StatusBadge } from "@/shared/ui";

import { getDisplayStatusInfo } from "../model/display-status-config";
import { ISSUE_STATUS_COLUMNS } from "../model/status-columns";
import type { IssueRow } from "../model/issue-row";
import { type IssueStatus } from "../model/types";
import { useUpdateIssueMutation } from "../hooks/use-issue-mutations";

export interface IssuesArchivedListProps {
  rows: IssueRow[];
  onOpen: (id: string) => void;
  /** `issue:update` — without it a drag cannot change status. */
  canUpdate?: boolean;
}

/** Archived issues as a grouped (by status) draggable list — kibo-ui List view. */
export function IssuesArchivedList({ rows, onOpen, canUpdate = true }: IssuesArchivedListProps) {
  const updateMutation = useUpdateIssueMutation();

  const handleMove = (id: string, toStatus: string) =>
    // The promise goes back to the list: a refused save puts the row back.
    updateMutation.mutateAsync(
      { uuid: id, data: { status: toStatus as IssueStatus } },
      {
        onSuccess: () => showSuccessToast("Status updated"),
        onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to update status")),
      },
    );

  return (
    <ListView<IssueRow>
      groups={ISSUE_STATUS_COLUMNS}
      items={rows}
      getId={(r) => r.id}
      getGroup={(r) => r.status}
      onItemMove={canUpdate ? handleMove : undefined}
      renderItem={(r) => <ArchivedRow row={r} onOpen={onOpen} />}
    />
  );
}

function ArchivedRow({ row, onOpen }: { row: IssueRow; onOpen: (id: string) => void }) {
  const info = getDisplayStatusInfo(row.displayStatus);
  return (
    <div className="flex w-full items-center gap-3" onClick={() => onOpen(row.id)}>
      <span className="shrink-0 text-xs font-medium text-muted-foreground">{row.issueNumber}</span>
      <span className="truncate text-sm font-medium">{row.name}</span>
      {info ? (
        <StatusBadge label={info.label} color={info.color} className="shrink-0 text-xs" />
      ) : null}
      <span className="ml-auto shrink-0 text-xs text-muted-foreground">{row.dueDate}</span>
      {row.assigneeName !== "—" ? (
        <span className="shrink-0 text-xs text-muted-foreground">{row.assigneeName}</span>
      ) : null}
    </div>
  );
}
