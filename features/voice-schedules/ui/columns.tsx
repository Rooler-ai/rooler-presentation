import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { MoreHorizontal, Pencil, Play, Trash2 } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Switch } from "@/shared/ui/components/switch";
import { OutlineStatusBadge } from "@/shared/ui";
import { cn } from "@/shared/lib/cn";

import type { ScheduleRow } from "../model/schedule-row";

export interface ScheduleColumnActions {
  onToggleActive: (row: ScheduleRow, next: boolean) => void;
  onEdit: (row: ScheduleRow) => void;
  onRunNow: (row: ScheduleRow) => void;
  onDelete: (row: ScheduleRow) => void;
  /** `voice:call` — write actions are hidden without it (never disabled). */
  canManage: boolean;
}

const mutedText = "text-label-secondary text-sm";

export function getScheduleColumns(actions: ScheduleColumnActions): ColumnDef<ScheduleRow>[] {
  return [
    {
      id: "name",
      header: "Schedule",
      accessorKey: "name",
      cell: ({ row }) => (
        <span className="truncate text-sm font-medium text-label">{row.original.name}</span>
      ),
      size: 260,
      minSize: 180,
      enableHiding: false,
    },
    {
      id: "assistant",
      header: "Call type",
      accessorKey: "assistantName",
      enableSorting: false,
      cell: ({ row }) => <span className="truncate text-sm">{row.original.assistantName}</span>,
      size: 200,
      minSize: 140,
    },
    {
      id: "cadence",
      header: "Cadence",
      accessorKey: "cadence",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.cadence}</span>,
      size: 220,
      minSize: 160,
    },
    {
      id: "recipients",
      header: "Recipients",
      accessorKey: "recipients",
      enableSorting: false,
      cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.recipients}</span>,
      size: 110,
      minSize: 90,
    },
    {
      id: "nextRunAt",
      header: "Next run",
      accessorKey: "nextRunAt",
      cell: ({ row }) => (
        <span className={cn("text-sm", row.original.isActive ? "text-label" : mutedText)}>
          {row.original.nextRunAt}
        </span>
      ),
      size: 160,
      minSize: 130,
    },
    {
      id: "lastRunAt",
      header: "Last run",
      accessorKey: "lastRunAt",
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-2">
          <span className={mutedText}>{row.original.lastRunAt}</span>
          {row.original.lastSkippedReason ? (
            <OutlineStatusBadge
              label={row.original.lastSkippedReason.replace(/_/g, " ")}
              className="text-accent-orange"
            />
          ) : null}
        </span>
      ),
      size: 220,
      minSize: 150,
    },
    {
      id: "runsCount",
      header: "Runs",
      accessorKey: "runsCount",
      cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.runsCount}</span>,
      size: 80,
      minSize: 70,
    },
    {
      id: "isActive",
      header: "Active",
      accessorKey: "isActive",
      cell: ({ row }) =>
        actions.canManage ? (
          <Switch
            checked={row.original.isActive}
            onCheckedChange={(next) => actions.onToggleActive(row.original, next)}
            onClick={(e) => e.stopPropagation()}
            aria-label={row.original.isActive ? "Pause schedule" : "Resume schedule"}
          />
        ) : (
          <OutlineStatusBadge
            label={row.original.isActive ? "Active" : "Paused"}
            className={row.original.isActive ? "text-accent-green" : "text-label-secondary"}
          />
        ),
      size: 90,
      minSize: 80,
    },
    {
      id: "actions",
      header: "",
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) =>
        actions.canManage ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={(e) => e.stopPropagation()}
                aria-label="Schedule actions"
              >
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onSelect={() => actions.onEdit(row.original)}>
                <Pencil className="mr-2 size-4" /> Edit
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => actions.onRunNow(row.original)}>
                <Play className="mr-2 size-4" /> Run now
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={() => actions.onDelete(row.original)}
              >
                <Trash2 className="mr-2 size-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null,
      size: 56,
      minSize: 56,
    },
  ];
}
