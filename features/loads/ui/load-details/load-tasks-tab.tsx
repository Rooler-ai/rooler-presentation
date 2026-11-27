"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { AssigneesPicker } from "@/entities/member";
import type { LoadTaskPriority, LoadTaskRead } from "@/shared/api/generated/models";
import { usePressOutside, useUrlParam } from "@/shared/hooks";
import { isSaveKey, LOAD_DETAIL_TASK_PARAM } from "@/shared/lib";
import {
  assigneeNames,
  ConfirmDialog,
  showErrorToast,
  kanbanCardActionGuard as cardActionGuard,
  kanbanDragGuard as dragGuard,
  KanbanView,
  LabelsChip,
  LabelsPicker,
  stopKanbanDrag as stopDrag,
  TaskPeopleAvatars,
  type KanbanColumnDef,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import {
  IconAttachment01,
  IconBell,
  IconCheck,
  IconClipboardCheck,
  IconPlus,
  IconTrash01,
} from "@/shared/ui/icons";

import {
  useCreateLoadTaskMutation,
  useDeleteLoadTaskMutation,
  useLoadTaskLabelSuggestions,
  useLoadTasksQuery,
  useUpdateLoadTaskMutation,
} from "../../hooks";
import { getAssigneeMembershipError } from "../../model/load-task-errors";
import {
  loadTaskFormSchema,
  loadTaskPriority,
  type LoadTaskFormValues,
} from "../../model/load-task-form";
import {
  LOAD_TASK_STATUSES,
  loadTaskColumn,
  type LoadTaskStatus,
} from "../../model/load-task-status";
import { ScopeChip } from "./load-task-chips";
import { LoadTaskDialog } from "./load-task-dialog";
import { LoadTaskFormFields, taskFormValues } from "./load-task-form-fields";
import { LoadTaskPriorityPicker, PriorityChip } from "./load-task-priority-picker";
import {
  LoadTaskScopePicker,
  scopeLabel,
  taskScopeValue,
  type LoadTaskScopeOptions,
  type TaskScopeValue,
} from "./load-task-scope-picker";
import { SectionHeading } from "./section-heading";

const COLUMNS: KanbanColumnDef[] = LOAD_TASK_STATUSES.map(({ id, label }) => ({ id, label }));
const getTaskId = (task: LoadTaskRead) => task.uuid;
const getTaskColumn = (task: LoadTaskRead) => loadTaskColumn(task.status);

export interface LoadTasksTabProps {
  loadUuid: string;
  /** `load:update` — without it the board is read-only: no create, edit, delete or move. */
  canEdit: boolean;
  /** The load's trips and stops a task can be pinned to. */
  scopeOptions?: LoadTaskScopeOptions;
  /** The load's company — a new task's assignees must have access to it (422 otherwise). */
  companyUuid?: string | null;
}

const NO_SCOPE_OPTIONS: LoadTaskScopeOptions = { trips: [], stops: [] };

/**
 * The load page's Tasks tab (Figma 689:9827): the load's tasks as a To Do /
 * In Progress / Done board. Dropping a card in another column PATCHes its
 * status; each column's "Create" opens the inline form in its place. A card's
 * title opens the task's dialog (kept in `?task=`, so a link opens it too),
 * its chips and avatar change it in place, and its hover trash deletes it
 * after a confirm.
 */
export function LoadTasksTab({
  loadUuid,
  canEdit,
  scopeOptions = NO_SCOPE_OPTIONS,
  companyUuid = null,
}: LoadTasksTabProps) {
  const tasksQuery = useLoadTasksQuery(loadUuid);
  const updateTask = useUpdateLoadTaskMutation(loadUuid);
  const deleteTask = useDeleteLoadTaskMutation(loadUuid);
  /* The column whose inline create form is open — one at a time. */
  const [createIn, setCreateIn] = useState<LoadTaskStatus | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<LoadTaskRead | null>(null);
  const [openTaskUuid, setOpenTaskUuid] = useUrlParam(LOAD_DETAIL_TASK_PARAM, {
    method: "replace",
    native: true,
  });

  const renderColumnFooter = (columnId: string) => {
    const status = loadTaskColumn(columnId);
    return createIn === status ? (
      <LoadTaskForm
        loadUuid={loadUuid}
        status={status}
        scopeOptions={scopeOptions}
        companyUuid={companyUuid}
        onClose={() => setCreateIn(null)}
      />
    ) : (
      <button
        type="button"
        onClick={() => setCreateIn(status)}
        className="flex w-full items-center gap-2 rounded-xl px-3 py-1 text-sm font-medium text-label-secondary hover:bg-surface-tertiary"
      >
        <IconPlus className="size-4 shrink-0" aria-hidden />
        Create
      </button>
    );
  };

  const renderCard = (task: LoadTaskRead) => (
    <LoadTaskCard
      task={task}
      scopeOptions={scopeOptions}
      onOpen={() => setOpenTaskUuid(task.uuid)}
      {...(canEdit
        ? {
            onAssign: (assigneeUuids: string[]) =>
              updateTask.mutate(
                { taskUuid: task.uuid, payload: { assignee_uuids: assigneeUuids } },
                {
                  // The hook leaves this 422 to its caller; the card has no field to land it on.
                  onError: (error) => {
                    const message = getAssigneeMembershipError(error);
                    if (message) showErrorToast(message);
                  },
                },
              ),
            onPriorityChange: (priority: LoadTaskPriority) =>
              updateTask.mutate({ taskUuid: task.uuid, payload: { priority } }),
            onLabelsChange: (labels: string[]) =>
              updateTask.mutate({ taskUuid: task.uuid, payload: { labels } }),
            // Both sent: setting one clears the other, as the API allows only one.
            onScopeChange: ({ waypointUuid, tripUuid }: TaskScopeValue) =>
              updateTask.mutate({
                taskUuid: task.uuid,
                payload: { waypoint_uuid: waypointUuid, trip_uuid: tripUuid },
              }),
            onDelete: () => setTaskToDelete(task),
          }
        : {})}
    />
  );

  const confirmDelete = () => {
    if (!taskToDelete) return;
    const { uuid } = taskToDelete;
    deleteTask.mutate(uuid, { onSuccess: () => setTaskToDelete(null) });
  };

  return (
    <section className="flex flex-1 flex-col gap-3 bg-surface p-4">
      <SectionHeading>Tasks</SectionHeading>
      {tasksQuery.isPending ? (
        <div className="flex justify-center py-10">
          <Spinner className="size-6 text-label-tertiary" />
        </div>
      ) : tasksQuery.isError ? (
        <CompactErrorFallback
          message="Could not load the tasks."
          onRetry={() => void tasksQuery.refetch()}
        />
      ) : (
        <KanbanView<LoadTaskRead>
          variant="refresh"
          className="gap-2"
          columns={COLUMNS}
          items={tasksQuery.data}
          getId={getTaskId}
          getColumn={getTaskColumn}
          onItemMove={(taskUuid, toColumn) =>
            updateTask.mutate({ taskUuid, payload: { status: toColumn } })
          }
          disabled={!canEdit}
          renderCard={renderCard}
          renderColumnFooter={canEdit ? renderColumnFooter : undefined}
        />
      )}

      {/* Out here, not in the card: the dialog's presses would otherwise bubble
          into the card's drag listeners. */}
      <ConfirmDialog
        open={taskToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setTaskToDelete(null);
        }}
        title="Delete this task?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteTask.isPending}
        onConfirm={confirmDelete}
      />

      <LoadTaskDialog
        loadUuid={loadUuid}
        taskUuid={openTaskUuid}
        listTask={tasksQuery.data?.find((task) => task.uuid === openTaskUuid)}
        scopeOptions={scopeOptions}
        canEdit={canEdit}
        onClose={() => setOpenTaskUuid(null)}
      />
    </section>
  );
}

/**
 * A board card (Figma 2920:74083): the title — with delete on hover — over a
 * footer of the labels, priority and reference chips, the attachment count and
 * the caller's reminder bell, and the assignee's avatar, which opens the
 * picker. The note is not on the card; the task's dialog shows it.
 */
function LoadTaskCard({
  task,
  scopeOptions,
  onOpen,
  onAssign,
  onPriorityChange,
  onLabelsChange,
  onScopeChange,
  onDelete,
}: {
  task: LoadTaskRead;
  scopeOptions: LoadTaskScopeOptions;
  /** Opens the task's dialog — read-only boards too. */
  onOpen: () => void;
  /** All handlers omitted → a read-only card. The whole new list; `[]` unassigns. */
  onAssign?: (assigneeUuids: string[]) => void;
  onPriorityChange?: (priority: LoadTaskPriority) => void;
  /** The whole new set — the API replaces the array. */
  onLabelsChange?: (labels: string[]) => void;
  onScopeChange?: (scope: TaskScopeValue) => void;
  onDelete?: () => void;
}) {
  const names = assigneeNames(task.assignees);
  const who = names.length ? names.join(", ") : "Unassigned";
  const avatars = <TaskPeopleAvatars names={names} />;
  const scopeValue = taskScopeValue(task);
  const scope = scopeLabel(scopeValue, scopeOptions);
  const priority = loadTaskPriority(task.priority);
  return (
    /* Anywhere on the card opens the task, its padding too (pulled out to the
       card's edge). The title is the button a keyboard reaches; its click
       bubbles here like any other. */
    <div onClick={onOpen} className="-m-3 flex w-[calc(100%+1.5rem)] flex-col gap-3 p-3">
      <div className="flex items-start gap-2.5">
        {/* Only keys are kept from the card: a press still drags it. */}
        <button
          type="button"
          onKeyDown={stopDrag}
          aria-label={`${task.title}. Open task`}
          className="min-w-0 flex-1 cursor-pointer text-left text-sm font-medium wrap-break-word text-label"
        >
          {task.title}
        </button>
        {onDelete ? (
          /* Shown while the card is hovered, or while it has focus. */
          <button
            type="button"
            aria-label="Delete task"
            className="mt-0.5 shrink-0 cursor-pointer text-label-secondary opacity-0 transition-opacity group-hover/kanban-card:opacity-100 hover:text-label focus-visible:opacity-100"
            {...dragGuard}
            onClick={(event) => {
              event.stopPropagation();
              onDelete();
            }}
          >
            <IconTrash01 className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>
      <div aria-hidden className="h-px bg-line" />
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1">
          {onLabelsChange ? (
            <div className="shrink-0" {...cardActionGuard}>
              <LabelsPicker
                value={task.labels ?? []}
                onChange={onLabelsChange}
                useSuggestions={useLoadTaskLabelSuggestions}
              >
                <LabelsChip labels={task.labels} />
              </LabelsPicker>
            </div>
          ) : (
            <LabelsChip labels={task.labels} disabled />
          )}
          {onPriorityChange ? (
            <div className="flex shrink-0" {...cardActionGuard}>
              <LoadTaskPriorityPicker value={priority} onChange={onPriorityChange}>
                <PriorityChip priority={priority} />
              </LoadTaskPriorityPicker>
            </div>
          ) : (
            <PriorityChip priority={priority} disabled />
          )}
          {/* The task's number (TSK-000042); backfilled, but nullable on the API. */}
          {task.reference ? (
            <span className="flex h-6 min-w-0 items-center gap-1 rounded-lg border border-line px-1.5 text-sm font-medium text-label-secondary">
              <IconClipboardCheck className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{task.reference}</span>
            </span>
          ) : null}
          {task.attachment_count ? (
            <span
              title={`${task.attachment_count} attachment${task.attachment_count === 1 ? "" : "s"}`}
              className="flex h-6 shrink-0 items-center gap-0.5 text-sm font-medium text-label-secondary"
            >
              <IconAttachment01 className="size-4 shrink-0" aria-hidden />
              {task.attachment_count}
            </span>
          ) : null}
          {task.reminder && !task.reminder.notified_at ? (
            <IconBell
              className="size-4 shrink-0 text-label-secondary"
              aria-label="You have a reminder on this task"
            />
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {onScopeChange ? (
            <div className="flex" {...cardActionGuard}>
              <LoadTaskScopePicker
                value={scopeValue}
                options={scopeOptions}
                onChange={onScopeChange}
              >
                <ScopeChip scope={scope} />
              </LoadTaskScopePicker>
            </div>
          ) : scope ? (
            <ScopeChip scope={scope} disabled />
          ) : null}
          {onAssign ? (
            <div className="flex" {...cardActionGuard}>
              <AssigneesPicker
                value={(task.assignees ?? []).map((person) => person.uuid)}
                knownPeople={task.assignees ?? []}
                onChange={onAssign}
                companyUuid={task.company.uuid}
              >
                <button
                  type="button"
                  aria-label={`Assignees: ${who}. Change`}
                  title={who}
                  className="flex cursor-pointer rounded-lg hover:opacity-80 data-[state=open]:ring-2 data-[state=open]:ring-primary-disabled-light"
                >
                  {avatars}
                </button>
              </AssigneesPicker>
            </div>
          ) : (
            <span title={who}>{avatars}</span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The inline create form of a column (Figma 4635:81224): Title and
 * Description, then the labels, assignee and stop pickers and the ✓ that
 * saves. The stop picker has no design yet; it borrows its neighbours' look.
 * Enter in either box saves too (Shift+Enter breaks a Description line);
 * Escape or a press elsewhere drops it.
 */
function LoadTaskForm({
  loadUuid,
  status,
  scopeOptions,
  companyUuid,
  onClose,
}: {
  loadUuid: string;
  status: LoadTaskStatus;
  scopeOptions: LoadTaskScopeOptions;
  companyUuid: string | null;
  onClose: () => void;
}) {
  const createTask = useCreateLoadTaskMutation(loadUuid);
  const isPending = createTask.isPending;
  const onPointerDownCapture = usePressOutside(onClose, isPending);
  const form = useForm<LoadTaskFormValues>({
    resolver: zodResolver(loadTaskFormSchema),
    defaultValues: taskFormValues(),
    mode: "onChange",
  });

  useEffect(() => {
    form.setFocus("title");
  }, [form]);

  const canSubmit = form.formState.isValid && !isPending;

  const onSubmit = form.handleSubmit((values) => {
    createTask.mutate(
      {
        title: values.title,
        note: values.note || null,
        labels: values.labels,
        priority: values.priority,
        assignee_uuids: values.assignee_uuids,
        waypoint_uuid: values.waypoint_uuid || null,
        trip_uuid: values.trip_uuid || null,
        status,
      },
      {
        onSuccess: onClose,
        // An assignee who is not a member of the LOAD's company: on the field, not a toast.
        onError: (error) => {
          const message = getAssigneeMembershipError(error);
          if (message) form.setError("assignee_uuids", { message });
        },
      },
    );
  });

  /* Escape closes the form — but not when it comes from a picker's popover,
     which is portalled out of this DOM and closes itself. Then the key stops
     here, like every key in the form (see `dragGuard`). */
  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === "Escape" && event.currentTarget.contains(event.target as Node)) {
      onClose();
    } else if (isSaveKey(event)) {
      // Instead of the key's own effect: reopening a picker, or the title input's
      // native submit, which would skip `canSubmit`.
      event.preventDefault();
      if (canSubmit) void onSubmit();
    }
    event.stopPropagation();
  };

  return (
    <Form {...form}>
      <form
        onSubmit={onSubmit}
        {...dragGuard}
        onKeyDown={onKeyDown}
        onPointerDownCapture={onPointerDownCapture}
        className="flex w-full flex-col gap-2 rounded-2xl border-2 border-primary bg-surface p-3"
      >
        <LoadTaskFormFields
          form={form}
          scopeOptions={scopeOptions}
          companyUuid={companyUuid}
          trailing={
            <button
              type="submit"
              disabled={!canSubmit}
              aria-label="Create task"
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-primary text-white hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-primary-disabled"
            >
              {isPending ? (
                <Spinner className="size-4" />
              ) : (
                <IconCheck className="size-5" aria-hidden />
              )}
            </button>
          }
        />
      </form>
    </Form>
  );
}
