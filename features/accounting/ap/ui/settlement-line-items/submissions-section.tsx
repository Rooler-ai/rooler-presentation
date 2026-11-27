"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { AtSign, CalendarDays, CircleDot, Hash, Radio, TriangleAlert } from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  SubmissionApprovalStatus,
  SubmissionDeliveryStatus,
  type SubmissionDeliveryRead,
} from "@/shared/api/generated/models";

import { useSubmissionLookupQuery } from "../../hooks/use-submissions-query";
import { formatApDate, formatApStatus } from "../../lib/formatters";
import { ColumnHeader } from "../column-header";
import type { SettlementLineSectionProps } from "./types";

/** Delivery-status → badge tone. Local — deliveries only surface here. */
const DELIVERY_BADGE: Record<SubmissionDeliveryStatus, string> = {
  [SubmissionDeliveryStatus.sent]:
    "border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  [SubmissionDeliveryStatus.queued]:
    "border-transparent bg-amber-500/15 text-amber-700 dark:text-amber-400",
  [SubmissionDeliveryStatus.failed]: "border-transparent bg-destructive/15 text-destructive",
};

/** Approval-status → badge tone (shown in the section header). */
const APPROVAL_BADGE: Record<SubmissionApprovalStatus, string> = {
  [SubmissionApprovalStatus.approved]:
    "border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  [SubmissionApprovalStatus.pending]:
    "border-transparent bg-amber-500/15 text-amber-700 dark:text-amber-400",
  [SubmissionApprovalStatus.disapproved]: "border-transparent bg-destructive/15 text-destructive",
};

/**
 * The delivery log for this settlement's submission to its driver —
 * `GET /accounting/submissions/lookup`. Each row is one send attempt (channel,
 * status, when, errors). Read-only; send/resend from the settlement's "Send"
 * action. Shows a "not sent yet" empty state until the settlement is submitted.
 */
export function SubmissionsSection({ dplUuid, driverUuid }: SettlementLineSectionProps) {
  const { submission, deliveries, isLoading } = useSubmissionLookupQuery({ dplUuid, driverUuid });

  const columns = useMemo<ColumnDef<SubmissionDeliveryRead>[]>(
    () => [
      {
        id: "channel",
        accessorKey: "channel",
        header: () => <ColumnHeader icon={Radio} label="Channel" />,
        cell: ({ row }) => (
          <Badge variant="outline" className="font-normal capitalize">
            {row.original.channel}
          </Badge>
        ),
        size: 120,
        minSize: 100,
        enableSorting: false,
      },
      {
        id: "status",
        accessorKey: "status",
        header: () => <ColumnHeader icon={CircleDot} label="Status" />,
        cell: ({ row }) => (
          <Badge className={cn("font-medium", DELIVERY_BADGE[row.original.status])}>
            {formatApStatus(row.original.status)}
          </Badge>
        ),
        size: 110,
        minSize: 90,
        enableSorting: false,
      },
      {
        id: "attempt_number",
        accessorKey: "attempt_number",
        header: () => <ColumnHeader icon={Hash} label="Attempt" />,
        cell: ({ row }) => <span className="tabular-nums">{row.original.attempt_number}</span>,
        size: 90,
        minSize: 80,
      },
      {
        id: "recipient_address",
        accessorKey: "recipient_address",
        header: () => <ColumnHeader icon={AtSign} label="To" />,
        cell: ({ row }) => (
          <span className="truncate text-muted-foreground">
            {row.original.recipient_address ?? "—"}
          </span>
        ),
        size: 200,
        minSize: 130,
        enableSorting: false,
      },
      {
        id: "sent_at",
        accessorKey: "sent_at",
        header: () => <ColumnHeader icon={CalendarDays} label="Sent" />,
        cell: ({ row }) => (
          <span className="tabular-nums text-muted-foreground">
            {formatApDate(row.original.sent_at ?? row.original.queued_at)}
          </span>
        ),
        size: 120,
        minSize: 100,
      },
      {
        id: "error_message",
        accessorKey: "error_message",
        header: () => <ColumnHeader icon={TriangleAlert} label="Error" />,
        cell: ({ row }) =>
          row.original.error_message ? (
            <span className="truncate text-destructive" title={row.original.error_message}>
              {row.original.error_message}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
        size: 200,
        minSize: 120,
        enableSorting: false,
      },
    ],
    [],
  );

  // Never sent → distinct empty state (not an error).
  if (!isLoading && !submission) {
    return (
      <div className="flex min-h-[140px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-8 text-center">
        <p className="text-sm font-medium text-foreground">Not sent yet</p>
        <p className="text-sm text-muted-foreground">
          Use the Send action to deliver this settlement to the driver.
        </p>
      </div>
    );
  }

  return (
    <div className="flex max-h-[min(420px,45vh)] min-h-[140px] flex-col">
      <DataGridTable<SubmissionDeliveryRead, unknown>
        tableId={`ap-submission-deliveries-${dplUuid}`}
        columns={columns}
        data={deliveries}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        renderBeforeBody={
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-sm font-medium text-foreground">Submission</span>
            {submission?.reference_number ? (
              <span className="text-xs tabular-nums text-muted-foreground">
                {submission.reference_number}
              </span>
            ) : null}
            {submission ? (
              <Badge className={cn("font-medium", APPROVAL_BADGE[submission.approval_status])}>
                {formatApStatus(submission.approval_status)}
              </Badge>
            ) : null}
          </div>
        }
        compactLayout
        flushToolbar
        unclippedToolbar
        virtualized={false}
        estimatedRowHeight={40}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
      />
    </div>
  );
}
