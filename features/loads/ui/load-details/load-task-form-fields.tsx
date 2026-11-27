"use client";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";

import type { LoadTaskRead, LoadTaskUpdate } from "@/shared/api/generated/models";
import { AssigneesPicker, useAssigneeNames } from "@/entities/member";
import {
  EditTextareaField,
  EditTextField,
  LabelsChip,
  LabelsPicker,
  TaskPeopleAvatars,
} from "@/shared/ui";
import { FormField, FormItem, FormMessage } from "@/shared/ui/components/form";

import { useLoadTaskLabelSuggestions } from "../../hooks";
import {
  DEFAULT_LOAD_TASK_PRIORITY,
  loadTaskPriority,
  type LoadTaskFormValues,
} from "../../model/load-task-form";
import { ScopeChip } from "./load-task-chips";
import { LoadTaskPriorityPicker, PriorityChip } from "./load-task-priority-picker";
import {
  LoadTaskScopePicker,
  scopeLabel,
  taskScopeValue,
  type LoadTaskScopeOptions,
  type TaskScopeValue,
} from "./load-task-scope-picker";

/** A task form's starting values: blank for a create, the task's own for an edit. */
export function taskFormValues(task?: LoadTaskRead): LoadTaskFormValues {
  const scope = task ? taskScopeValue(task) : null;
  return {
    title: task?.title ?? "",
    note: task?.note ?? "",
    labels: task?.labels ?? [],
    priority: task ? loadTaskPriority(task.priority) : DEFAULT_LOAD_TASK_PRIORITY,
    assignee_uuids: (task?.assignees ?? []).map((person) => person.uuid),
    waypoint_uuid: scope?.waypointUuid ?? "",
    trip_uuid: scope?.tripUuid ?? "",
  };
}

/**
 * What an edit changed, as a PATCH body — only those fields, the API's
 * partial update. `{}` when nothing did. A stop/trip change sends both: the
 * API holds at most one, so setting one clears the other.
 */
export function taskChanges(task: LoadTaskRead, values: LoadTaskFormValues): LoadTaskUpdate {
  const changes: LoadTaskUpdate = {};
  if (values.title !== task.title) changes.title = values.title;
  const note = values.note || null;
  if (note !== (task.note?.trim() || null)) changes.note = note;
  const labels = task.labels ?? [];
  if (values.labels.length !== labels.length || values.labels.some((l) => !labels.includes(l))) {
    changes.labels = values.labels;
  }
  if (values.priority !== loadTaskPriority(task.priority)) changes.priority = values.priority;
  const assignees = (task.assignees ?? []).map((person) => person.uuid);
  if (
    values.assignee_uuids.length !== assignees.length ||
    values.assignee_uuids.some((uuid) => !assignees.includes(uuid))
  ) {
    changes.assignee_uuids = values.assignee_uuids;
  }
  const scope = taskScopeValue(task);
  const waypointUuid = values.waypoint_uuid || null;
  const tripUuid = values.trip_uuid || null;
  if (waypointUuid !== scope.waypointUuid || tripUuid !== scope.tripUuid) {
    changes.waypoint_uuid = waypointUuid;
    changes.trip_uuid = tripUuid;
  }
  return changes;
}

export interface LoadTaskFormFieldsProps {
  form: UseFormReturn<LoadTaskFormValues>;
  scopeOptions: LoadTaskScopeOptions;
  /** Closes the picker row on the right — the inline form's ✓. */
  trailing?: ReactNode;
  /** The load's company — the assignee picker offers only people with access to it. */
  companyUuid?: string | null;
}

/**
 * The column's create form fields (Figma 4635:81224): Title and Description,
 * then the labels, priority, assignee and stop pickers. The caller owns the
 * `<form>`, its submit and its keys. (The dialog edits a task in its own layout.)
 * An assignee outside the load's company comes back as a 422 that the caller
 * lands on `assignee_uuids` — its message shows under the row.
 */
export function LoadTaskFormFields({
  form,
  scopeOptions,
  trailing,
  companyUuid = null,
}: LoadTaskFormFieldsProps) {
  const { namesOf, remember } = useAssigneeNames();

  const [waypointUuid, tripUuid] = form.watch(["waypoint_uuid", "trip_uuid"]);
  const scopeValue: TaskScopeValue = {
    waypointUuid: waypointUuid || null,
    tripUuid: tripUuid || null,
  };
  const setScope = (next: TaskScopeValue) => {
    form.setValue("waypoint_uuid", next.waypointUuid ?? "", { shouldDirty: true });
    form.setValue("trip_uuid", next.tripUuid ?? "", { shouldDirty: true });
  };

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <EditTextField control={form.control} name="title" label="Title" />
        <EditTextareaField control={form.control} name="note" label="Description" />
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <FormField
            control={form.control}
            name="labels"
            render={({ field }) => (
              <LabelsPicker
                value={field.value}
                onChange={field.onChange}
                useSuggestions={useLoadTaskLabelSuggestions}
              >
                <LabelsChip labels={field.value} size="md" />
              </LabelsPicker>
            )}
          />
          <FormField
            control={form.control}
            name="priority"
            render={({ field }) => (
              <LoadTaskPriorityPicker value={field.value} onChange={field.onChange}>
                <PriorityChip priority={field.value} size="md" />
              </LoadTaskPriorityPicker>
            )}
          />
          <FormField
            control={form.control}
            name="assignee_uuids"
            render={({ field }) => {
              const names = namesOf(field.value);
              const who = names.length ? names.join(", ") : "Unassigned";
              return (
                <AssigneesPicker
                  live
                  companyUuid={companyUuid}
                  value={field.value}
                  onChange={(next) => {
                    form.clearErrors("assignee_uuids");
                    field.onChange(next);
                  }}
                  onPick={remember}
                >
                  <button
                    type="button"
                    aria-label={`Assignees: ${who}. Change`}
                    title={who}
                    className="flex cursor-pointer rounded-[10px] hover:opacity-80 data-[state=open]:ring-2 data-[state=open]:ring-primary-disabled-light"
                  >
                    <TaskPeopleAvatars names={names} size="md" />
                  </button>
                </AssigneesPicker>
              );
            }}
          />
          <LoadTaskScopePicker value={scopeValue} options={scopeOptions} onChange={setScope}>
            <ScopeChip scope={scopeLabel(scopeValue, scopeOptions)} size="md" />
          </LoadTaskScopePicker>
        </div>
        {trailing}
      </div>
      <FormField
        control={form.control}
        name="assignee_uuids"
        render={() => (
          // FormMessage reads its id from FormItem; outside one it throws.
          <FormItem className="gap-0">
            <FormMessage className="text-sm" />
          </FormItem>
        )}
      />
    </>
  );
}
