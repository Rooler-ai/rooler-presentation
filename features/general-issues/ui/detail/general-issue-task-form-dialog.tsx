"use client";

import { getApiErrorMessage } from "@/shared/lib/errors";

import React, { useEffect } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Trash2 } from "lucide-react";

import {
  TaskStatus,
  type GeneralIssueTaskCreate,
  type GeneralIssueTaskRead,
} from "@/shared/api/generated/models";
import { generalIssueTaskFormSchema, type GeneralIssueTaskFormValues } from "@/shared/schemas";
import { DateField, TableStatusDot, showErrorToast, showSuccessToast } from "@/shared/ui";
import { AssigneeSelect } from "@/entities/member";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Textarea } from "@/shared/ui/components/textarea";

import { useCreateGeneralIssueTaskMutation, useUpdateGeneralIssueTaskMutation } from "../../hooks";
import { formatGeneralIssueDate } from "../../lib/format";
import { GENERAL_ISSUE_TASK_STATUS_OPTIONS } from "../../model";

const DEFAULT_VALUES: GeneralIssueTaskFormValues = {
  title: "",
  status: TaskStatus.todo,
  assignee_uuid: null,
  due_date: "",
  display_order: 0,
  note: "",
};

const textOrNull = (v: string | undefined): string | null => (v?.trim() ? v.trim() : null);

/** Inverse of {@link toPayload}: prefill the form from an existing task. */
function taskToFormValues(t: GeneralIssueTaskRead): GeneralIssueTaskFormValues {
  return {
    title: t.title,
    status: t.status,
    assignee_uuid: t.assignee?.uuid ?? null,
    due_date: t.due_date ?? "",
    display_order: t.display_order,
    note: t.note ?? "",
  };
}

/** Map validated form values to the backend create/update payload. */
function toPayload(v: GeneralIssueTaskFormValues): GeneralIssueTaskCreate {
  return {
    title: v.title.trim(),
    status: v.status,
    assignee_uuid: v.assignee_uuid ? v.assignee_uuid : null,
    due_date: textOrNull(v.due_date),
    display_order: Number(v.display_order) || 0,
    note: textOrNull(v.note),
  };
}

/** Titled group of form fields — keeps the modal scannable. */
function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3">
      <h3 className="border-b pb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Read-only label/value pair (system dates, completion). */
function ReadonlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      <span className="text-sm text-muted-foreground tabular-nums">{value}</span>
    </div>
  );
}

export type GeneralIssueTaskFormMode = "create" | "edit";

export interface GeneralIssueTaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Issue the task belongs to. */
  issueUuid: string;
  /** The issue's company — the assignee picker offers only people with access to it. */
  companyUuid?: string | null;
  /** "create" opens a blank form; "edit" prefills from {@link task}. */
  mode: GeneralIssueTaskFormMode;
  /** The task being viewed/edited — required in "edit" mode. */
  task?: GeneralIssueTaskRead | null;
  /** Edit mode only — ask the parent to run its delete confirmation flow. */
  onRequestDelete?: (task: GeneralIssueTaskRead) => void;
  /**
   * RBAC — without `general_issue:update` the modal still opens (a board card
   * has no other way to show its fields) but every control is inert and the
   * footer offers only Close.
   */
  readOnly?: boolean;
}

/**
 * Shared task details / create / edit modal — one Dialog, one form, mode switched
 * via `mode`. Used by both the Table and Kanban views. Create posts a new task;
 * edit PATCHes the existing one and also surfaces the read-only system fields and
 * a Delete action. Both invalidate only the issue's tasks query so the active
 * view refreshes in place.
 */
export function GeneralIssueTaskFormDialog({
  open,
  onOpenChange,
  issueUuid,
  companyUuid = null,
  mode,
  task = null,
  onRequestDelete,
  readOnly = false,
}: GeneralIssueTaskFormDialogProps) {
  const isEdit = mode === "edit";
  const createTask = useCreateGeneralIssueTaskMutation(issueUuid);
  const updateTask = useUpdateGeneralIssueTaskMutation(issueUuid);

  const form = useForm<GeneralIssueTaskFormValues>({
    resolver: zodResolver(
      generalIssueTaskFormSchema,
    ) as unknown as Resolver<GeneralIssueTaskFormValues>,
    defaultValues: DEFAULT_VALUES,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  // Prefill (edit) or clear (create) whenever the modal opens for a new target.
  useEffect(() => {
    if (!open) return;
    form.reset(isEdit && task ? taskToFormValues(task) : DEFAULT_VALUES);
  }, [open, isEdit, task, form]);

  const handleOpenChange = (value: boolean) => {
    if (!value) form.reset(DEFAULT_VALUES);
    onOpenChange(value);
  };

  const handleSubmit = async (values: GeneralIssueTaskFormValues) => {
    const payload = toPayload(values);
    try {
      if (isEdit && task) {
        await updateTask.mutateAsync({ taskUuid: task.uuid, payload });
        showSuccessToast("Task updated.");
      } else {
        await createTask.mutateAsync(payload);
        showSuccessToast("Task created.");
      }
      handleOpenChange(false);
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, `Failed to ${isEdit ? "update" : "create"} task`));
    }
  };

  const title = readOnly ? "Task" : isEdit ? "Edit Task" : "Create Task";
  const submitLabel = isEdit ? "Save Changes" : "Create Task";
  const isSubmitting = form.formState.isSubmitting || createTask.isPending || updateTask.isPending;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="flex max-h-[90vh] flex-col gap-0 overflow-hidden sm:max-w-lg"
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="flex min-h-0 flex-1 flex-col">
            <fieldset disabled={readOnly} className="grid min-w-0 gap-6 overflow-y-auto py-2 pr-1">
              <FormSection title="General Information">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          placeholder="Task title"
                          className="h-8 text-sm"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => {
                      const selected = GENERAL_ISSUE_TASK_STATUS_OPTIONS.find(
                        (o) => o.value === field.value,
                      );
                      return (
                        <FormItem>
                          <FormLabel>Status</FormLabel>
                          <Select value={field.value ?? undefined} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger className="h-8 text-sm">
                                <SelectValue placeholder="Select status…">
                                  {selected && (
                                    <span className="flex items-center gap-2">
                                      <TableStatusDot color={selected.color} />
                                      {selected.label}
                                    </span>
                                  )}
                                </SelectValue>
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {GENERAL_ISSUE_TASK_STATUS_OPTIONS.map((item) => (
                                <SelectItem key={item.value} value={item.value}>
                                  <span className="flex items-center gap-2">
                                    <TableStatusDot color={item.color} />
                                    {item.label}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />
                  <FormField
                    control={form.control}
                    name="assignee_uuid"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Assignee</FormLabel>
                        <FormControl>
                          <AssigneeSelect
                            value={field.value ?? null}
                            onChange={field.onChange}
                            companyUuid={companyUuid}
                            placeholder="Select assignee…"
                            className="h-8"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </FormSection>

              <FormSection title="Schedule">
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="due_date"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Due Date</FormLabel>
                        <FormControl>
                          <DateField
                            value={field.value ?? ""}
                            onChange={field.onChange}
                            placeholder="Pick a date"
                            className="h-8"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="display_order"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Display Order</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="number"
                            min={0}
                            value={field.value ?? 0}
                            onChange={(e) => field.onChange(e.target.value)}
                            className="h-8 text-sm"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                {isEdit && task ? (
                  <ReadonlyField
                    label="Completed At"
                    value={formatGeneralIssueDate(task.completed_at)}
                  />
                ) : null}
              </FormSection>

              <FormSection title="Note">
                <FormField
                  control={form.control}
                  name="note"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Note</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          value={field.value ?? ""}
                          placeholder="Add a note…"
                          rows={4}
                          className="text-sm"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </FormSection>

              {isEdit && task ? (
                <FormSection title="System Information">
                  <div className="grid grid-cols-2 gap-3">
                    <ReadonlyField
                      label="Created At"
                      value={formatGeneralIssueDate(task.created_at)}
                    />
                    <ReadonlyField
                      label="Updated At"
                      value={formatGeneralIssueDate(task.updated_at)}
                    />
                  </div>
                </FormSection>
              ) : null}
            </fieldset>

            <DialogFooter className="mt-4 gap-2 sm:justify-between">
              {!readOnly && isEdit && task && onRequestDelete ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  disabled={isSubmitting}
                  onClick={() => onRequestDelete(task)}
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={() => handleOpenChange(false)}
                >
                  {readOnly ? "Close" : "Cancel"}
                </Button>
                {readOnly ? null : (
                  <Button type="submit" size="sm" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        Saving…
                      </>
                    ) : (
                      submitLabel
                    )}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
