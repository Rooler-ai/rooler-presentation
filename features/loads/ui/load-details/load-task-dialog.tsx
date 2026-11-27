"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { AssigneesPicker, useAssigneeNames } from "@/entities/member";
import type { LoadTaskDetail, LoadTaskRead, LoadTaskUpdate } from "@/shared/api/generated/models";
import { isSaveKey } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { formatTaskDateTime } from "@/shared/lib/format";
import { PriorityFlag } from "@/shared/ui";
import {
  assigneeNames,
  DetailFactStrip,
  FormModal,
  LabelsPicker,
  LabelTag,
  TaskPeopleAvatars,
  TaskPersonAvatar,
  type DetailFact,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconChevronDown, IconEdit02, IconShare06, IconTag03 } from "@/shared/ui/icons";

import {
  useLoadTaskLabelSuggestions,
  useLoadTaskQuery,
  useUpdateLoadTaskMutation,
} from "../../hooks";
import { getAssigneeMembershipError } from "../../model/load-task-errors";
import {
  loadTaskFormSchema,
  loadTaskPriority,
  type LoadTaskFormValues,
} from "../../model/load-task-form";
import { LoadTaskAttachments } from "./load-task-attachments";
import { taskChanges, taskFormValues } from "./load-task-form-fields";
import { LoadTaskPriorityPicker } from "./load-task-priority-picker";
import { LoadTaskReminder } from "./load-task-reminder";
import {
  LoadTaskScopePicker,
  scopeLabel,
  taskScopeValue,
  type LoadTaskScopeOptions,
  type TaskScopeValue,
} from "./load-task-scope-picker";
import { LoadTaskShareDialog } from "./load-task-share-dialog";

const EDIT_FORM_ID = "load-task-edit-form";

/** The footer's 36px icon buttons (Figma 4914:70137). */
const iconButtonClass =
  "flex size-9 cursor-pointer items-center justify-center rounded-[10px] border border-line bg-surface text-label hover:bg-surface-tertiary";

function Person({ name, empty }: { name: string | null | undefined; empty: string }) {
  const trimmed = name?.trim();
  if (!trimmed) return <span className="font-medium text-label-tertiary">{empty}</span>;
  return (
    <span className="flex min-w-0 items-center gap-1">
      <TaskPersonAvatar name={trimmed} />
      <span className="truncate">{trimmed}</span>
    </span>
  );
}

/** The task's assignees in one cell: one by name, several as avatars + "first +N". */
function People({ names }: { names: string[] }) {
  if (names.length <= 1) return <Person name={names[0]} empty="Unassigned" />;
  return (
    <span className="flex min-w-0 items-center gap-1" title={names.join(", ")}>
      <TaskPeopleAvatars names={names} />
      <span className="truncate">
        {names[0]} +{names.length - 1}
      </span>
    </span>
  );
}

/** The facts no edit touches. */
const fixedFacts = (task: LoadTaskRead): Record<"created" | "reporter" | "id", DetailFact> => ({
  created: { label: "Created date", value: formatTaskDateTime(task.created_at) },
  reporter: { label: "Reporter", value: <Person name={task.created_by?.full_name} empty="—" /> },
  id: { label: "Task id", value: task.reference ?? "—" },
});

export interface LoadTaskDialogProps {
  loadUuid: string;
  /** The open task; `null` keeps the dialog closed. */
  taskUuid: string | null;
  /** The board's copy of it, shown at once while the full task loads. */
  listTask?: LoadTaskRead;
  scopeOptions: LoadTaskScopeOptions;
  /** `load:update` — without it the dialog only shows the task. */
  canEdit: boolean;
  onClose: () => void;
}

/**
 * A task's dialog (Figma 4890:68348), opened from its card or a `?task=`
 * link. It shows who the task is assigned to, when and by whom it was
 * created, its number and labels, then its title and description. The share
 * button sends it to colleagues or copies its link (anyone who can see it may
 * share it); ✏️ opens the same layout for editing (no design of its own yet)
 * — the assignee, priority, labels, stop, title and description change where
 * they stand. Save sends only what changed and goes back to the view, Cancel
 * goes back without saving, Close drops the edit with the dialog. The caller's
 * reminder and the attachments sit under the cards in both modes: they are
 * their own requests, not part of the edit.
 */
export function LoadTaskDialog({
  loadUuid,
  taskUuid,
  listTask,
  scopeOptions,
  canEdit,
  onClose,
}: LoadTaskDialogProps) {
  const taskQuery = useLoadTaskQuery(loadUuid, taskUuid);
  const updateTask = useUpdateLoadTaskMutation(loadUuid);
  const task: LoadTaskRead | LoadTaskDetail | undefined = taskQuery.data ?? listTask;
  // Only the detail lists the files; the board's copy carries the count.
  const attachments = taskQuery.data?.attachments;
  /* The task being edited — another task opened in the same dialog starts in
     the view without an effect to reset it. */
  const [editingUuid, setEditingUuid] = useState<string | null>(null);
  const editing = canEdit && task !== undefined && editingUuid === task.uuid;
  const [sharing, setSharing] = useState(false);

  const close = () => {
    setEditingUuid(null);
    setSharing(false);
    onClose();
  };

  const save = (changes: LoadTaskUpdate, onAssigneeError: (message: string) => void) => {
    if (!task || updateTask.isPending) return;
    if (Object.keys(changes).length === 0) {
      setEditingUuid(null);
      return;
    }
    updateTask.mutate(
      { taskUuid: task.uuid, payload: changes },
      {
        onSuccess: () => setEditingUuid(null),
        // An assignee who is not a member of the LOAD's company: on the field, not a toast.
        onError: (error) => {
          const message = getAssigneeMembershipError(error);
          if (message) onAssigneeError(message);
        },
      },
    );
  };

  const footer = editing ? (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 w-25 rounded-xl"
        disabled={updateTask.isPending}
        onClick={() => setEditingUuid(null)}
      >
        Cancel
      </Button>
      <Button
        type="submit"
        form={EDIT_FORM_ID}
        className="h-9 w-25 rounded-xl"
        disabled={updateTask.isPending}
      >
        {updateTask.isPending ? <Spinner className="size-4" /> : "Save"}
      </Button>
    </>
  ) : (
    <>
      {task ? (
        <div className="mr-auto flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Share task"
            title="Share"
            onClick={() => setSharing(true)}
            className={iconButtonClass}
          >
            <IconShare06 className="size-4" aria-hidden />
          </button>
          {canEdit ? (
            <button
              type="button"
              aria-label="Edit task"
              title="Edit"
              onClick={() => setEditingUuid(task.uuid)}
              className={iconButtonClass}
            >
              <IconEdit02 className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
      ) : null}
      <Button type="button" variant="outline" className="h-9 w-25 rounded-xl" onClick={close}>
        Cancel
      </Button>
    </>
  );

  return (
    <>
      <FormModal
        open={Boolean(taskUuid)}
        onOpenChange={(open) => {
          if (!open) close();
        }}
        title={editing ? "Edit task" : "Tasks"}
        size="xl"
        footer={footer}
      >
        {task ? (
          <div className="flex flex-col gap-2">
            {editing ? (
              <LoadTaskEditForm task={task} scopeOptions={scopeOptions} onSave={save} />
            ) : (
              <LoadTaskDetails task={task} scopeOptions={scopeOptions} />
            )}
            <div className="flex flex-col divide-y divide-line rounded-2xl border border-line">
              <LoadTaskReminder loadUuid={loadUuid} taskUuid={task.uuid} reminder={task.reminder} />
              <LoadTaskAttachments
                loadUuid={loadUuid}
                taskUuid={task.uuid}
                attachments={attachments}
                count={attachments?.length ?? task.attachment_count ?? 0}
                canEdit={canEdit}
              />
            </div>
          </div>
        ) : taskQuery.isError ? (
          <CompactErrorFallback
            message="Could not open the task — it may have been deleted."
            onRetry={() => void taskQuery.refetch()}
          />
        ) : (
          <div className="flex justify-center py-10">
            <Spinner className="size-6 text-label-tertiary" />
          </div>
        )}
      </FormModal>
      {task ? (
        <LoadTaskShareDialog
          open={sharing}
          onOpenChange={setSharing}
          loadUuid={loadUuid}
          task={task}
        />
      ) : null}
    </>
  );
}

/** The labels as the design draws them (Figma 4890:66572): the tag, then each label. */
function TagList({ labels, empty }: { labels: string[]; empty: string }) {
  return (
    <>
      <span className="flex size-6 shrink-0 items-center justify-center rounded-lg border border-primary text-primary">
        <IconTag03 className="size-4" aria-hidden />
      </span>
      {labels.length ? (
        labels.map((label) => <LabelTag key={label} label={label} />)
      ) : (
        <span className="text-sm font-medium text-label-tertiary">{empty}</span>
      )}
    </>
  );
}

/* A value that opens a picker in edit mode: the same text, with a hover wash
   and a chevron to say it can be changed. */
const editableValueClass =
  "flex max-w-full min-w-0 cursor-pointer items-center gap-1 rounded-lg text-left hover:bg-surface-tertiary focus-visible:bg-surface-tertiary focus-visible:outline-none data-[state=open]:bg-surface-tertiary";

/**
 * The task's two cards (Figma 4890:68348) — the facts with the labels, priority
 * and stop, then the title and description. One layout for both modes: given a
 * `form`, the assignee, priority, labels, stop, title and description become
 * editable where they stand, and the rest stays as it is.
 */
function LoadTaskDetails({
  task,
  scopeOptions,
  form,
}: {
  task: LoadTaskRead;
  scopeOptions: LoadTaskScopeOptions;
  form?: UseFormReturn<LoadTaskFormValues>;
}) {
  const facts = fixedFacts(task);
  const { namesOf, remember } = useAssigneeNames(task.assignees ?? []);
  const [waypointUuid, tripUuid] = form?.watch(["waypoint_uuid", "trip_uuid"]) ?? [];
  const scopeValue: TaskScopeValue = form
    ? { waypointUuid: waypointUuid || null, tripUuid: tripUuid || null }
    : taskScopeValue(task);
  const scope = scopeLabel(scopeValue, scopeOptions);
  const note = task.note?.trim();

  const assignee = form ? (
    <FormField
      control={form.control}
      name="assignee_uuids"
      render={({ field }) => {
        const names = namesOf(field.value);
        return (
          <FormItem className="gap-0.5">
            <AssigneesPicker
              live
              companyUuid={task.company.uuid}
              value={field.value}
              onChange={(next) => {
                form.clearErrors("assignee_uuids");
                field.onChange(next);
              }}
              onPick={remember}
            >
              <button
                type="button"
                aria-label={`Assignees: ${names.join(", ") || "Unassigned"}. Change`}
                className={cn(editableValueClass, "pr-1")}
              >
                <People names={names} />
                <IconChevronDown className="size-4 shrink-0 text-label-tertiary" aria-hidden />
              </button>
            </AssigneesPicker>
            <FormMessage className="whitespace-normal text-xs" />
          </FormItem>
        );
      }}
    />
  ) : (
    <People names={assigneeNames(task.assignees)} />
  );

  const priority = form ? (
    <FormField
      control={form.control}
      name="priority"
      render={({ field }) => (
        <LoadTaskPriorityPicker
          value={field.value}
          onChange={field.onChange}
          triggerClassName={cn(editableValueClass, "pr-1")}
        >
          <PriorityFlag priority={field.value} />
          <IconChevronDown className="size-4 shrink-0 text-label-tertiary" aria-hidden />
        </LoadTaskPriorityPicker>
      )}
    />
  ) : (
    <PriorityFlag priority={loadTaskPriority(task.priority)} />
  );

  const scopeText = (
    <span className="truncate text-sm font-semibold text-label">
      {scope?.label ?? "Whole load"}
    </span>
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="overflow-hidden rounded-2xl border border-line bg-surface-secondary">
        <DetailFactStrip
          className="rounded-none border-0 border-b"
          items={[
            { label: "Assignees", value: assignee },
            { label: "Priority", value: priority },
            facts.created,
            facts.reporter,
            facts.id,
          ]}
        />
        {/* The stop sits under Task id, a quarter wide like the cells above. */}
        <div className="flex">
          <div className="flex min-w-0 flex-3 flex-col gap-1 px-4 py-3">
            <p className="text-sm font-medium text-label-tertiary">Tags</p>
            {form ? (
              <FormField
                control={form.control}
                name="labels"
                render={({ field }) => (
                  <LabelsPicker
                    value={field.value}
                    onChange={field.onChange}
                    useSuggestions={useLoadTaskLabelSuggestions}
                  >
                    <button
                      type="button"
                      aria-label="Change labels"
                      className={cn(editableValueClass, "-mx-1 -my-0.5 flex-wrap px-1 py-0.5")}
                    >
                      <TagList labels={field.value} empty="Add labels" />
                    </button>
                  </LabelsPicker>
                )}
              />
            ) : (
              <div className="flex flex-wrap items-center gap-1">
                <TagList labels={task.labels ?? []} empty="No labels" />
              </div>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1 border-l border-line px-4 py-3">
            <p className="text-sm font-medium text-label-tertiary">Stop</p>
            {form ? (
              <LoadTaskScopePicker
                value={scopeValue}
                options={scopeOptions}
                onChange={(next) => {
                  form.setValue("waypoint_uuid", next.waypointUuid ?? "", { shouldDirty: true });
                  form.setValue("trip_uuid", next.tripUuid ?? "", { shouldDirty: true });
                }}
              >
                <button
                  type="button"
                  title={scope?.title}
                  aria-label={`Stop: ${scope?.title ?? "Whole load"}. Change`}
                  className={cn(editableValueClass, "-mx-1 h-6 self-start px-1")}
                >
                  {scopeText}
                  <IconChevronDown className="size-4 shrink-0 text-label-tertiary" aria-hidden />
                </button>
              </LoadTaskScopePicker>
            ) : (
              <span title={scope?.title} className="flex h-6 items-center">
                {scopeText}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col rounded-2xl border border-line">
        <div className="flex flex-col gap-0.5 border-b border-line px-4 py-3">
          <p className="text-sm font-medium text-label-tertiary">Title</p>
          {form ? (
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem className="gap-1">
                  <FormControl>
                    <Input
                      {...field}
                      aria-label="Title"
                      maxLength={255}
                      className="-mx-2 h-9 w-[calc(100%+1rem)] rounded-lg border-line px-2 text-base font-semibold text-label shadow-none"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : (
            <p className="text-base font-semibold wrap-break-word text-label">{task.title}</p>
          )}
        </div>
        <div className="flex flex-col gap-0.5 px-4 py-3">
          <p className="text-sm font-medium text-label-tertiary">Description</p>
          {form ? (
            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Textarea
                      {...field}
                      aria-label="Description"
                      placeholder="Add a description"
                      className="field-sizing-content -mx-2 max-h-80 min-h-20 w-[calc(100%+1rem)] resize-none rounded-lg border-line px-2 py-1.5 text-sm font-medium text-label shadow-none placeholder:text-label-tertiary"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          ) : note ? (
            <p className="text-sm font-medium wrap-break-word whitespace-pre-wrap text-label">
              {note}
            </p>
          ) : (
            <p className="text-sm font-medium text-label-tertiary">No description</p>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The dialog's edit mode: the view's own layout with its editable parts open
 * (see `LoadTaskDetails`). The footer's Save submits it (`form=`), and so does
 * Enter (Shift+Enter breaks a Description line).
 */
function LoadTaskEditForm({
  task,
  scopeOptions,
  onSave,
}: {
  task: LoadTaskRead;
  scopeOptions: LoadTaskScopeOptions;
  /** `onAssigneeError` lands the assignee-membership 422 on the form's field. */
  onSave: (changes: LoadTaskUpdate, onAssigneeError: (message: string) => void) => void;
}) {
  /* What the form started from. A save is judged against this, not the task
     as it is by then: if the full task (or a refetch) lands mid-edit with a
     colleague's change, comparing to that would send the form's older value
     back and quietly undo it. */
  const [base] = useState(task);
  const form = useForm<LoadTaskFormValues>({
    resolver: zodResolver(loadTaskFormSchema),
    defaultValues: taskFormValues(base),
    mode: "onChange",
  });

  useEffect(() => {
    form.setFocus("title");
  }, [form]);

  const onSubmit = form.handleSubmit((values) =>
    onSave(taskChanges(base, values), (message) => form.setError("assignee_uuids", { message })),
  );

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (isSaveKey(event)) {
      event.preventDefault();
      void onSubmit();
    }
  };

  return (
    <Form {...form}>
      <form id={EDIT_FORM_ID} onSubmit={onSubmit} onKeyDown={onKeyDown}>
        <LoadTaskDetails task={task} scopeOptions={scopeOptions} form={form} />
      </form>
    </Form>
  );
}
