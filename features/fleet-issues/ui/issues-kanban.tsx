"use client";

import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { CalendarDays, Container, ListChecks, Truck, Wrench } from "lucide-react";

import { CompanyBadge, KanbanView, StatusBadge, useShowCompanyColumn } from "@/shared/ui";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";

import { getDisplayStatusInfo } from "../model/display-status-config";
import { ISSUE_STATUS_COLUMNS } from "../model/status-columns";
import type { IssueRow } from "../model/issue-row";
import { type IssueStatus } from "../model/types";
import { useUpdateIssueMutation } from "../hooks/use-issue-mutations";

export interface IssuesKanbanProps {
  rows: IssueRow[];
  onOpen: (id: string) => void;
  /** `issue:update` — without it a drag cannot change status. */
  canUpdate?: boolean;
}

export function IssuesKanban({ rows, onOpen, canUpdate = true }: IssuesKanbanProps) {
  const updateMutation = useUpdateIssueMutation();
  const showCompany = useShowCompanyColumn();

  const handleMove = (id: string, toStatus: string) =>
    // The promise goes back to the board: a refused save puts the card back.
    updateMutation.mutateAsync(
      { uuid: id, data: { status: toStatus as IssueStatus } },
      {
        onSuccess: () => showSuccessToast("Status updated"),
        onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to update status")),
      },
    );

  return (
    <KanbanView<IssueRow>
      columns={ISSUE_STATUS_COLUMNS}
      items={rows}
      getId={(r) => r.id}
      getColumn={(r) => r.status}
      onItemMove={handleMove}
      disabled={!canUpdate}
      renderCard={(r) => <IssueCard row={r} onOpen={onOpen} showCompany={showCompany} />}
    />
  );
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function MetaChip({ icon: Icon, children }: { icon: typeof Truck; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className="h-3 w-3 shrink-0" />
      <span className="truncate">{children}</span>
    </span>
  );
}

function IssueCard({
  row,
  onOpen,
  showCompany,
}: {
  row: IssueRow;
  onOpen: (id: string) => void;
  /** Several companies on the board — the footer names the card's carrier. */
  showCompany: boolean;
}) {
  const info = getDisplayStatusInfo(row.displayStatus);
  const hasUnit = row.truckNumber !== "—" || row.trailerNumber !== "—";

  return (
    <div
      onClick={() => onOpen(row.id)}
      className="flex w-full flex-col gap-2 border-l-2 pl-2.5"
      style={{ borderLeftColor: info?.color ?? "transparent" }}
    >
      {/* Header: task # + due-status chip */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-muted-foreground">{row.issueNumber}</span>
        {info ? (
          <StatusBadge label={info.label} color={info.color} className="text-[11px]" />
        ) : null}
      </div>

      {/* Title */}
      <p className="line-clamp-2 text-sm font-medium leading-snug">{row.name}</p>

      {/* Meta */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
        {hasUnit ? (
          row.truckNumber !== "—" ? (
            <MetaChip icon={Truck}>{row.truckNumber}</MetaChip>
          ) : (
            <MetaChip icon={Container}>{row.trailerNumber}</MetaChip>
          )
        ) : null}
        {row.procedureName !== "—" ? <MetaChip icon={Wrench}>{row.procedureName}</MetaChip> : null}
        {row.dueDate !== "—" ? <MetaChip icon={CalendarDays}>{row.dueDate}</MetaChip> : null}
        {row.taskTotal > 0 ? (
          <MetaChip icon={ListChecks}>
            {row.taskDone}/{row.taskTotal}
          </MetaChip>
        ) : null}
      </div>

      {/* Footer: assignee */}
      <div className="flex items-center gap-1.5 pt-0.5">
        {row.assigneeName !== "—" ? (
          <>
            <Avatar className="size-5 shrink-0 text-[9px]">
              <AvatarFallback>{initials(row.assigneeName)}</AvatarFallback>
            </Avatar>
            <span className="truncate text-[11px] text-muted-foreground">{row.assigneeName}</span>
          </>
        ) : (
          <span className="text-[11px] text-muted-foreground/60">Unassigned</span>
        )}
        {showCompany ? (
          <CompanyBadge
            company={row.company}
            className="ml-auto max-w-[50%] shrink-0 text-[11px] text-muted-foreground"
          />
        ) : null}
      </div>
    </div>
  );
}
