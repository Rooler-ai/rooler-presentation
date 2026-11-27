import type { LoadTaskRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { PriorityFlag, companyColumn } from "@/shared/ui";
import type { ColumnDef } from "@/shared/ui/data-grid-table";

import { loadTaskPriority } from "../../model/load-task-form";
import { LOAD_TASK_STATUSES, loadTaskColumn } from "../../model/load-task-status";
import { loadTaskLoadLabel } from "../../model/my-load-tasks";

export interface MyLoadTaskColumnsOptions {
  /**
   * Add the Company column — only while the selection spans several companies
   * (a one-company view keeps the layout it had).
   */
  showCompany: boolean;
}

const statusLabel = (status: string): string =>
  LOAD_TASK_STATUSES.find((s) => s.id === loadTaskColumn(status))?.label ?? status;

/** The "My tasks" grid: what the task is, on which load, how urgent, by when. */
export function getMyLoadTaskColumns({
  showCompany,
}: MyLoadTaskColumnsOptions): ColumnDef<LoadTaskRead>[] {
  const columns: ColumnDef<LoadTaskRead>[] = [
    {
      id: "reference",
      header: "Task",
      accessorFn: (task) => task.reference ?? "",
      cell: ({ row }) => (
        <span className="text-sm text-label-secondary tabular-nums">
          {row.original.reference || "—"}
        </span>
      ),
      size: 130,
      minSize: 100,
    },
    {
      id: "title",
      header: "Title",
      accessorKey: "title",
      cell: ({ row }) => (
        <span className="truncate text-sm font-medium text-label">{row.original.title}</span>
      ),
      size: 320,
      minSize: 180,
      enableHiding: false,
    },
    {
      id: "load",
      header: "Load",
      accessorFn: (task) => loadTaskLoadLabel(task.load),
      cell: ({ row }) => (
        <span className="truncate text-sm text-primary">
          {loadTaskLoadLabel(row.original.load)}
        </span>
      ),
      size: 150,
      minSize: 110,
    },
    {
      id: "status",
      header: "Status",
      accessorFn: (task) => statusLabel(task.status),
      cell: ({ row }) => (
        <span className="text-sm text-label">{statusLabel(row.original.status)}</span>
      ),
      size: 130,
      minSize: 110,
    },
    {
      id: "priority",
      header: "Priority",
      accessorFn: (task) => loadTaskPriority(task.priority),
      cell: ({ row }) => <PriorityFlag priority={loadTaskPriority(row.original.priority)} />,
      size: 130,
      minSize: 110,
    },
    {
      id: "due_date",
      header: "Due",
      accessorFn: (task) => task.due_date ?? "",
      cell: ({ row }) => (
        <span className="text-sm text-label-secondary">
          {row.original.due_date ? formatDate(row.original.due_date) : "—"}
        </span>
      ),
      size: 130,
      minSize: 100,
    },
  ];
  return showCompany
    ? [
        ...columns.slice(0, 3),
        companyColumn<LoadTaskRead>((task) => task.company),
        ...columns.slice(3),
      ]
    : columns;
}
