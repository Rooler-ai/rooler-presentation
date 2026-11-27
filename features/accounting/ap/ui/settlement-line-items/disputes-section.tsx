"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { CalendarDays, CircleDot, FileText, MessageSquare, Pencil, Tag } from "lucide-react";

import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import { cn } from "@/shared/lib/cn";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import {
  SubmissionDisputeStatus,
  type SubmissionDisputeQueueItem,
} from "@/shared/api/generated/models";

import {
  useInfiniteDisputesQuery,
  useSubmissionLookupQuery,
} from "../../hooks/use-submissions-query";
import { formatApDate, formatApStatus } from "../../lib/formatters";
import { ColumnHeader } from "../column-header";
import { ResolveDisputeDrawer } from "./resolve-dispute-drawer";
import type { SettlementLineSectionProps } from "./types";

const DISPUTE_BADGE: Record<SubmissionDisputeStatus, string> = {
  [SubmissionDisputeStatus.open]:
    "border-transparent bg-amber-500/15 text-amber-700 dark:text-amber-400",
  [SubmissionDisputeStatus.resolved]:
    "border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
};

/**
 * Disputes raised on this settlement's submission —
 * `GET /accounting/submissions/disputes`, scoped to the settlement's submission.
 * Each open dispute has a Resolve action that opens the resolution drawer.
 * Shows a "no disputes" empty state until one is raised.
 */
export function DisputesSection({ dplUuid, driverUuid }: SettlementLineSectionProps) {
  const { submission } = useSubmissionLookupQuery({ dplUuid, driverUuid });
  const { rows, isLoading } = useInfiniteDisputesQuery({ submissionUuid: submission?.uuid });

  const [editing, setEditing] = useState<SubmissionDisputeQueueItem | null>(null);

  const columns = useMemo<ColumnDef<SubmissionDisputeQueueItem>[]>(
    () => [
      {
        id: "reason_code",
        accessorKey: "reason_code",
        header: () => <ColumnHeader icon={Tag} label="Reason" />,
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.reason_code ? formatApStatus(row.original.reason_code) : "—"}
          </span>
        ),
        size: 150,
        minSize: 120,
      },
      {
        id: "reason_text",
        accessorKey: "reason_text",
        header: () => <ColumnHeader icon={FileText} label="Details" />,
        cell: ({ row }) => (
          <span className="truncate text-muted-foreground">{row.original.reason_text ?? "—"}</span>
        ),
        size: 220,
        minSize: 140,
        enableSorting: false,
      },
      {
        id: "status",
        accessorKey: "status",
        header: () => <ColumnHeader icon={CircleDot} label="Status" />,
        cell: ({ row }) => (
          <Badge className={cn("font-medium", DISPUTE_BADGE[row.original.status])}>
            {formatApStatus(row.original.status)}
          </Badge>
        ),
        size: 110,
        minSize: 90,
        enableSorting: false,
      },
      {
        id: "opened_at",
        accessorKey: "opened_at",
        header: () => <ColumnHeader icon={CalendarDays} label="Opened" />,
        cell: ({ row }) => (
          <span className="tabular-nums text-muted-foreground">
            {formatApDate(row.original.opened_at)}
          </span>
        ),
        size: 120,
        minSize: 100,
      },
      {
        id: "resolution_text",
        accessorKey: "resolution_text",
        header: () => <ColumnHeader icon={MessageSquare} label="Resolution" />,
        cell: ({ row }) => (
          <span className="truncate text-muted-foreground">
            {row.original.resolution_text ?? "—"}
          </span>
        ),
        size: 200,
        minSize: 120,
        enableSorting: false,
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) =>
          row.original.status === SubmissionDisputeStatus.open ? (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 cursor-pointer gap-1.5 px-2 text-muted-foreground hover:text-foreground"
                onClick={() => setEditing(row.original)}
                aria-label="Resolve dispute"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden />
                <span className="text-xs">Resolve</span>
              </Button>
            </div>
          ) : null,
        size: 110,
        minSize: 96,
        enableHiding: false,
        enableSorting: false,
      },
    ],
    [],
  );

  // No submission or no disputes → empty state (not an error).
  if (!isLoading && rows.length === 0) {
    return (
      <div className="flex min-h-[140px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-8 text-center">
        <p className="text-sm font-medium text-foreground">No disputes</p>
        <p className="text-sm text-muted-foreground">
          Disputes raised on this settlement&apos;s submission show up here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex max-h-[min(420px,45vh)] min-h-[140px] flex-col">
      <DataGridTable<SubmissionDisputeQueueItem, unknown>
        tableId={`ap-submission-disputes-${dplUuid}`}
        columns={columns}
        data={rows}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        renderBeforeBody={
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium text-foreground">Disputes</span>
            <span className="text-xs text-muted-foreground">
              Raised on this settlement&apos;s submission
            </span>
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

      <ResolveDisputeDrawer dispute={editing} onOpenChange={() => setEditing(null)} />
    </div>
  );
}
