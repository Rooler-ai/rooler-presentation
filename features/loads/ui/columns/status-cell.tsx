"use client";

import { Clock } from "lucide-react";

import { TableStatusDot } from "@/shared/ui";
import { getLoadStatusInfo } from "../../model/status-config";
import type { LoadRow } from "../../model/load";

interface StatusCellProps {
  row: { original: LoadRow };
}

const formatStatus = (status: string): string => status.replace(/_/g, " ");

export const StatusCell = ({ row }: StatusCellProps) => {
  const { effectiveStatus, pendingStatusChange } = row.original;
  const { color, label } = getLoadStatusInfo(effectiveStatus);

  return (
    <div className="flex w-full min-w-0 items-center gap-2">
      <TableStatusDot color={color} />
      <span className="truncate text-sm font-medium">{label}</span>
      {/* A driver is waiting on a decision. Approve/reject lives on the live
          board and the load detail — the board only flags that it is open. */}
      {pendingStatusChange ? (
        <span
          aria-label="Status change awaiting approval"
          title={`Driver requested: ${formatStatus(pendingStatusChange.current_status)} → ${formatStatus(
            pendingStatusChange.requested_status,
          )}`}
          className="shrink-0 text-amber-600"
        >
          <Clock className="size-4" />
        </span>
      ) : null}
    </div>
  );
};
