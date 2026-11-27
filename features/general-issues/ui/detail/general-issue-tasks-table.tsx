"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import type { ColumnDef } from "@/shared/ui/data-grid-table";
import { LayoutGrid, MoreHorizontal, Pencil, Table2, Trash2 } from "lucide-react";

import type { GeneralIssueTaskRead, TaskStatus } from "@/shared/api/generated/models";
import {
  ButtonsGroup,
  ButtonsGroupItem,
  ConfirmDialog,
  DataGridTable,
  showErrorToast,
  showSuccessToast,
  TableStatusDot,
} from "@/shared/ui";
import { IconPlus } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";
import { StatusSelector } from "@/shared/ui/status-selector";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { getErrorMessage } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";

import {
  useDeleteGeneralIssueTaskMutation,
  useGeneralIssueTasksQuery,
  useUpdateGeneralIssueTaskMutation,
} from "../../hooks";
import { formatGeneralIssueDate } from "../../lib/format";
import {
  GENERAL_ISSUE_TASK_STATUS_OPTIONS,
  getTaskStatusColor,
  getTaskStatusLabel,
} from "../../model";
import {
  GeneralIssueTaskFormDialog,
  type GeneralIssueTaskFormMode,
} from "./general-issue-task-form-dialog";
import { GeneralIssueTasksKanban } from "./general-issue-tasks-kanban";

const dash = (v: string | null | undefined) => (v && v.trim() !== "" ? v : "—");

type TasksView = "table" | "kanban";

interface DialogState {
  open: boolean;
  mode: GeneralIssueTaskFormMode;
  task: GeneralIssueTaskRead | null;
}

interface GeneralIssueTasksTableProps {
  issueUuid: string;
  /** The issue's company — task assignees must have access to it. */
  companyUuid?: string | null;
}

/**
 * Tasks checklist for an issue (embedded in the detail view) with full CRUD.
 * Owns its own data fetching so its loading / error / empty states stay isolated
 * from the rest of the detail page; task mutations refresh only this table.
 */
export function GeneralIssueTasksTable({
  issueUuid,
  companyUuid = null,
}: GeneralIssueTasksTableProps) {
  const { data, isLoading, isError, error, refetch, isFetching } =
    useGeneralIssueTasksQuery(issueUuid);
  const deleteTask = useDeleteGeneralIssueTaskMutation(issueUuid);
  const updateTask = useUpdateGeneralIssueTaskMutation(issueUuid);
  const tasks = data ?? [];
  // Tasks are rows of the issue — every write rides `general_issue:update`.
  const canUpdate = useCan(PERMISSIONS.GENERAL_ISSUE_UPDATE);

  const [view, setView] = useState<TasksView>("table");
  const isKanban = view === "kanban";
  const [dialog, setDialog] = useState<DialogState>({ open: false, mode: "create", task: null });
  const [taskToDelete, setTaskToDelete] = useState<GeneralIssueTaskRead | null>(null);

  const openCreate = () => setDialog({ open: true, mode: "create", task: null });
  const openEdit = (task: GeneralIssueTaskRead) => setDialog({ open: true, mode: "edit", task });

  // Inline status change (Table view) — PATCH immediately, refresh tasks only.
  const handleStatusChange = useCallback(
    (task: GeneralIssueTaskRead, status: string) => {
      if (status === task.status) return;
      updateTask.mutate(
        { taskUuid: task.uuid, payload: { status: status as TaskStatus } },
        {
          onSuccess: () => showSuccessToast("Task updated."),
          onError: (err) => showErrorToast(getErrorMessage(err)),
        },
      );
    },
    [updateTask],
  );

  const handleDelete = async () => {
    if (!taskToDelete) return;
    try {
      await deleteTask.mutateAsync(taskToDelete.uuid);
      showSuccessToast("Task deleted.");
      setTaskToDelete(null);
    } catch (err: unknown) {
      showErrorToast(getErrorMessage(err));
    }
  };

  const columns = useMemo<ColumnDef<GeneralIssueTaskRead>[]>(
    () => [
      {
        id: "title",
        accessorKey: "title",
        enableHiding: false,
        header: () => <span>Title</span>,
        cell: ({ row }) => <span className="font-medium">{dash(row.original.title)}</span>,
        size: 220,
        minSize: 160,
      },
      {
        id: "note",
        accessorKey: "note",
        header: () => <span>Note</span>,
        cell: ({ row }) => (
          <span className="block max-w-[280px] truncate text-muted-foreground">
            {dash(row.original.note)}
          </span>
        ),
        size: 240,
        minSize: 160,
      },
      {
        id: "status",
        accessorKey: "status",
        header: () => <span>Status</span>,
        cell: ({ row }) =>
          canUpdate ? (
            <StatusSelector
              value={row.original.status}
              onChange={(v) => handleStatusChange(row.original, v)}
              options={GENERAL_ISSUE_TASK_STATUS_OPTIONS}
            />
          ) : (
            <span className="flex items-center gap-2 px-2 text-sm">
              <TableStatusDot
                className="shrink-0"
                color={getTaskStatusColor(row.original.status)}
              />
              <span className="truncate">{getTaskStatusLabel(row.original.status)}</span>
            </span>
          ),
        size: 160,
        minSize: 130,
      },
      {
        id: "assignee",
        accessorKey: "assignee",
        header: () => <span>Assignee</span>,
        cell: ({ row }) => <span>{dash(row.original.assignee?.full_name)}</span>,
        size: 180,
        minSize: 140,
      },
      {
        id: "dueDate",
        accessorKey: "due_date",
        header: () => <span>Due Date</span>,
        cell: ({ row }) => <span>{formatGeneralIssueDate(row.original.due_date)}</span>,
        size: 140,
        minSize: 120,
      },
      {
        id: "completedAt",
        accessorKey: "completed_at",
        header: () => <span>Completed At</span>,
        cell: ({ row }) => <span>{formatGeneralIssueDate(row.original.completed_at)}</span>,
        size: 140,
        minSize: 120,
      },
      {
        id: "displayOrder",
        accessorKey: "display_order",
        header: () => <span className="block text-right">Display Order</span>,
        cell: ({ row }) => (
          <span className="block text-right tabular-nums">{row.original.display_order}</span>
        ),
        size: 120,
        minSize: 90,
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) =>
          canUpdate ? (
            <div className="flex justify-end">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground"
                    aria-label="Task actions"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem onSelect={() => openEdit(row.original)}>
                    <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => setTaskToDelete(row.original)}
                  >
                    <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : null,
        size: 56,
        minSize: 56,
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [canUpdate, handleStatusChange],
  );

  /* Display mode: Table ⇄ Kanban. Not in the Figma frame (3377:75268) but
     kept on purpose — the design-refresh segmented "Buttons" group, the same
     control the Fleet → Issues board uses, so it reads as part of the bar. */
  const viewSwitch = (
    <ButtonsGroup className="shrink-0">
      <ButtonsGroupItem
        aria-label="Table view"
        aria-pressed={!isKanban}
        className={cn(!isKanban && "bg-surface-secondary")}
        onClick={() => setView("table")}
      >
        <Table2 />
      </ButtonsGroupItem>
      <ButtonsGroupItem
        aria-label="Kanban view"
        aria-pressed={isKanban}
        className={cn(isKanban && "bg-surface-secondary")}
        onClick={() => setView("kanban")}
      >
        <LayoutGrid />
      </ButtonsGroupItem>
    </ButtonsGroup>
  );

  const createButton = canUpdate ? (
    <Button className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none" onClick={openCreate}>
      <IconPlus className="size-4" aria-hidden="true" />
      <span className="hidden sm:inline">Create task</span>
      <span className="sm:hidden">Create</span>
    </Button>
  ) : null;

  const dialogAndConfirm = (
    <>
      <GeneralIssueTaskFormDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((prev) => ({ ...prev, open }))}
        issueUuid={issueUuid}
        companyUuid={companyUuid}
        mode={dialog.mode}
        task={dialog.task}
        readOnly={!canUpdate}
        onRequestDelete={(task) => {
          // Hand off to the shared confirmation flow below.
          setDialog((prev) => ({ ...prev, open: false }));
          setTaskToDelete(task);
        }}
      />
      <ConfirmDialog
        open={taskToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setTaskToDelete(null);
        }}
        title="Are you sure you want to delete this task?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteTask.isPending}
        onConfirm={() => void handleDelete()}
      />
    </>
  );

  // Body for the active view. `undefined` → native table body (skeleton while
  // loading, rows otherwise). Error and Kanban replace the body but keep the
  // shared toolbar, so the view switcher stays put across states.
  let bodyOverride: ReactNode | undefined;
  if (isError) {
    bodyOverride = (
      <div
        role="alert"
        className="flex flex-col gap-3 rounded-lg border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
      >
        <p className="text-destructive">{getErrorMessage(error)}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          {isFetching ? "Retrying…" : "Retry"}
        </Button>
      </div>
    );
  } else if (isKanban) {
    bodyOverride = (
      <GeneralIssueTasksKanban
        issueUuid={issueUuid}
        tasks={tasks}
        onOpen={openEdit}
        canUpdate={canUpdate}
      />
    );
  } else if (!isLoading && tasks.length === 0) {
    bodyOverride = (
      <div className="rounded-lg border border-dashed p-8 text-sm text-muted-foreground">
        No tasks found.
      </div>
    );
  }

  return (
    <>
      <DataGridTable
        tableId={`general-issue-tasks-${issueUuid}`}
        columns={columns}
        data={tasks}
        getRowId={(row) => row.uuid}
        isLoading={isLoading}
        // The house list-table toolbar (Figma 3377:75298): the view switch,
        // the settings button and Create task, right-aligned.
        toolbarVariant="bar"
        renderToolbarLeft={() => viewSwitch}
        renderToolbarRight={() => createButton}
        hideViewOptions={isKanban}
        bodyOverride={bodyOverride}
        flushToolbar
        autoHeight
        virtualized={false}
        estimatedRowHeight={40}
        enableUserColumnPinLeft={false}
        enableUserColumnPinRight={false}
      />
      {dialogAndConfirm}
    </>
  );
}
