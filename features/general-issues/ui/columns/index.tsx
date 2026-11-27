"use client";

import React from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import {
  AlignLeft,
  Building2,
  CalendarCheck,
  CalendarPlus,
  CalendarX,
  Flag,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Trash2,
  User,
} from "lucide-react";
import { LuCircleDashed } from "react-icons/lu";

import { companyColumn, TableStatusDot } from "@/shared/ui";
import { StatusSelector, type StatusOption } from "@/shared/ui/status-selector";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";

import { formatGeneralIssueDate, formatTaskProgress } from "../../lib/format";
import {
  GENERAL_ISSUE_PRIORITY_OPTIONS,
  GENERAL_ISSUE_STATUS_OPTIONS,
  type GeneralIssueRow,
} from "../../model";

const headerWithIcon = (Icon: React.ComponentType<{ className?: string }>, label: string) => (
  <span className="flex items-center gap-1.5">
    <Icon className="h-3.5 w-3.5 shrink-0 opacity-60" />
    {label}
  </span>
);

/** Read-only dot + label for a viewer without update permission. */
const readOnlyStatusCell = (options: StatusOption[], value: string | null | undefined) => {
  const option = options.find((item) => item.value === value);
  if (!option) return <span className="px-2 text-sm">—</span>;
  return (
    <span className="flex items-center gap-2 px-2 text-sm">
      <TableStatusDot className="shrink-0" color={option.color} />
      <span className="truncate">{option.label}</span>
    </span>
  );
};

/** Plain text cell with the app-wide "—" empty fallback. */
const textCell = (value: string | null | undefined) => (
  <span className="truncate text-sm">{value?.trim() ? value : "—"}</span>
);

export interface GeneralIssueColumnActions {
  isMutating: boolean;
  /** RBAC — `general_issue:update`; inline pickers and the Edit item. */
  canUpdate: boolean;
  /** RBAC — `general_issue:delete`; the Delete item. */
  canDelete: boolean;
  onOpen: (row: GeneralIssueRow) => void;
  onEdit: (row: GeneralIssueRow) => void;
  onDelete: (row: GeneralIssueRow) => void;
  /** Inline status change — fires an immediate PATCH. */
  onChangeStatus: (row: GeneralIssueRow, status: string) => void;
  /** Inline priority change — fires an immediate PATCH. */
  onChangePriority: (row: GeneralIssueRow, priority: string) => void;
  /** The selection spans several companies (`useShowCompanyColumn()`) — adds the Company column. */
  showCompany?: boolean;
}

export const getGeneralIssueColumns = ({
  isMutating,
  canUpdate,
  canDelete,
  onOpen,
  onEdit,
  onDelete,
  onChangeStatus,
  onChangePriority,
  showCompany = false,
}: GeneralIssueColumnActions): ColumnDef<GeneralIssueRow>[] => [
  {
    id: "reference",
    accessorKey: "reference",
    enableHiding: false,
    header: () => headerWithIcon(LuCircleDashed, "Reference"),
    cell: ({ row }) => (
      <Button
        variant="link"
        className="h-auto justify-start p-0 text-sm font-medium"
        onClick={() => onOpen(row.original)}
      >
        {row.original.reference?.trim() ? row.original.reference : "Open"}
      </Button>
    ),
    size: 240,
    minSize: 200,
  },
  ...(showCompany
    ? [
        companyColumn<GeneralIssueRow>((row) => row.company, {
          empty: "organization",
        }),
      ]
    : []),
  {
    id: "title",
    accessorKey: "title",
    header: () => headerWithIcon(AlignLeft, "Title"),
    cell: ({ row }) => (
      <span className="block max-w-[360px] truncate text-sm font-medium">
        {row.original.title?.trim() ? row.original.title : "—"}
      </span>
    ),
    size: 320,
    minSize: 200,
  },
  {
    id: "status",
    accessorKey: "status",
    header: () => headerWithIcon(LuCircleDashed, "Status"),
    cell: ({ row }) =>
      canUpdate ? (
        <StatusSelector
          value={row.original.status}
          onChange={(value) => onChangeStatus(row.original, value)}
          options={GENERAL_ISSUE_STATUS_OPTIONS}
          disabled={isMutating}
        />
      ) : (
        readOnlyStatusCell(GENERAL_ISSUE_STATUS_OPTIONS, row.original.status)
      ),
    size: 170,
    minSize: 140,
  },
  {
    id: "priority",
    accessorKey: "priority",
    header: () => headerWithIcon(Flag, "Priority"),
    cell: ({ row }) =>
      canUpdate ? (
        <StatusSelector
          value={row.original.priority ?? ""}
          onChange={(value) => onChangePriority(row.original, value)}
          options={GENERAL_ISSUE_PRIORITY_OPTIONS}
          placeholder="—"
          disabled={isMutating}
        />
      ) : (
        readOnlyStatusCell(GENERAL_ISSUE_PRIORITY_OPTIONS, row.original.priority)
      ),
    size: 150,
    minSize: 120,
  },
  {
    id: "department",
    accessorKey: "departmentName",
    header: () => headerWithIcon(Building2, "Department"),
    cell: ({ row }) => textCell(row.original.departmentName),
    size: 180,
    minSize: 140,
  },
  {
    id: "assignee",
    accessorKey: "assigneeName",
    header: () => headerWithIcon(User, "Assignee"),
    cell: ({ row }) => textCell(row.original.assigneeName),
    size: 180,
    minSize: 140,
  },
  {
    id: "tasks",
    accessorKey: "taskTotal",
    header: () => headerWithIcon(ListChecks, "Tasks"),
    cell: ({ row }) => (
      <span className="text-sm tabular-nums">
        {formatTaskProgress(row.original.taskDone, row.original.taskTotal)}
      </span>
    ),
    size: 100,
    minSize: 80,
  },
  {
    id: "resolvedAt",
    accessorKey: "resolvedAt",
    header: () => headerWithIcon(CalendarCheck, "Resolved At"),
    cell: ({ row }) => (
      <span className="text-sm">{formatGeneralIssueDate(row.original.resolvedAt)}</span>
    ),
    size: 150,
    minSize: 130,
  },
  {
    id: "closedAt",
    accessorKey: "closedAt",
    header: () => headerWithIcon(CalendarX, "Closed At"),
    cell: ({ row }) => (
      <span className="text-sm">{formatGeneralIssueDate(row.original.closedAt)}</span>
    ),
    size: 150,
    minSize: 130,
  },
  {
    id: "createdAt",
    accessorKey: "createdAt",
    header: () => headerWithIcon(CalendarPlus, "Created At"),
    cell: ({ row }) => (
      <span className="text-sm">{formatGeneralIssueDate(row.original.createdAt)}</span>
    ),
    size: 150,
    minSize: 130,
  },
  {
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) =>
      // No permitted action — no menu, rather than an empty one.
      canUpdate || canDelete ? (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground"
                disabled={isMutating}
                aria-label="Row actions"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              {canUpdate ? (
                <DropdownMenuItem onSelect={() => onEdit(row.original)}>
                  <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                </DropdownMenuItem>
              ) : null}
              {canDelete ? (
                <>
                  {canUpdate ? <DropdownMenuSeparator /> : null}
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => onDelete(row.original)}
                  >
                    <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null,
    size: 56,
    minSize: 56,
    enableSorting: false,
    enableHiding: false,
  },
];
