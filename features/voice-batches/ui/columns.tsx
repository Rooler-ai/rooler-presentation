import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { Badge } from "@/shared/ui/components/badge";
import { OutlineStatusBadge } from "@/shared/ui";
import { TableStatusDot } from "@/shared/ui/table-cells";
import { cn } from "@/shared/lib/cn";

import type { BatchRow } from "../model/batch-row";
import { getBatchStatusInfo } from "../model/batch-status-config";
import type { BatchStatus } from "../model/types";

export interface BatchColumnActions {
  onOpen: (id: string) => void;
}

const mutedText = "text-muted-foreground text-sm";

export function getBatchColumns(actions: BatchColumnActions): ColumnDef<BatchRow>[] {
  return [
    {
      id: "name",
      header: "Batch",
      accessorKey: "name",
      cell: ({ row }) => (
        <button
          type="button"
          className="truncate text-left text-sm font-medium text-primary hover:underline"
          onClick={() => actions.onOpen(row.original.id)}
        >
          {row.getValue("name")}
        </button>
      ),
      size: 260,
      minSize: 180,
      enableHiding: false,
    },
    {
      id: "status",
      header: "Status",
      accessorKey: "status",
      enableSorting: false,
      cell: ({ row }) => {
        const info = getBatchStatusInfo(row.original.status as BatchStatus);
        return (
          <span className="inline-flex items-center gap-2">
            <TableStatusDot color={info.color} className="shrink-0" />
            <span className="text-sm">{info.label}</span>
          </span>
        );
      },
      size: 150,
      minSize: 130,
    },
    {
      id: "progress",
      header: "Progress",
      enableSorting: false,
      cell: ({ row }) => {
        const { completed, failed, total, progress } = row.original;
        return (
          <div className="flex min-w-[140px] items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
            </div>
            <span className={cn(mutedText, "tabular-nums")}>
              {completed + failed}/{total}
            </span>
          </div>
        );
      },
      size: 200,
      minSize: 160,
    },
    {
      id: "failed",
      header: "Failed",
      accessorKey: "failed",
      enableSorting: false,
      cell: ({ row }) => (
        <span
          className={cn(
            "text-sm tabular-nums",
            row.original.failed > 0 ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {row.original.failed}
        </span>
      ),
      size: 80,
      minSize: 70,
    },
    {
      id: "provider",
      header: "Provider",
      accessorKey: "provider",
      enableSorting: false,
      cell: ({ row }) => (
        <Badge variant="outline" className="uppercase text-[10px]">
          {row.original.provider}
        </Badge>
      ),
      size: 110,
      minSize: 90,
    },
    {
      id: "source",
      header: "Source",
      accessorFn: (row) => (row.scheduleUuid ? "scheduled" : "manual"),
      enableSorting: false,
      cell: ({ row }) =>
        row.original.scheduleUuid ? (
          <span className="inline-flex items-center gap-2">
            <OutlineStatusBadge label="Scheduled" className="text-primary" />
            <span className={mutedText}>{row.original.scheduledFor}</span>
          </span>
        ) : (
          <OutlineStatusBadge label="Manual" className="text-label-secondary" />
        ),
      size: 200,
      minSize: 150,
    },
    {
      id: "createdAt",
      header: "Created",
      accessorKey: "createdAt",
      cell: ({ row }) => <span className={mutedText}>{row.original.createdAt}</span>,
      size: 150,
      minSize: 130,
    },
  ];
}
