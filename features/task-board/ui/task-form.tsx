"use client";

import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { DepartmentSelector } from "@/entities/department";
import { AssigneesPicker, useAssigneeNames } from "@/entities/member";
import type { TaskColumnRead, TaskCreate } from "@/shared/api/generated/models";
import { isSaveKey } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { taskBoardTaskFormSchema, type TaskBoardTaskFormValues } from "@/shared/schemas";
import {
  EditDateField,
  EditFieldRow,
  EditSelectField,
  EditTextareaField,
  EditTextField,
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldSelectClassName,
  LabelsPicker,
  LabelTag,
} from "@/shared/ui";
import { Form, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconChevronDown } from "@/shared/ui/icons";

import { useTaskLabelSuggestions } from "../hooks";
import { CompanyField, PriorityFlag, TASK_PRIORITIES } from "@/shared/ui";

import { newTaskFormValues, taskCreateBody, type NewTaskDefaults } from "../model";

/* A picker's trigger in the 50px float-label frame, so the labels and assignees
   read as fields like the selects next to them: empty, the label rests in the
   middle; filled, it floats over the picked names. */
const pickerFieldClass = cn(
  floatingFieldSelectClassName,
  "flex cursor-pointer items-center gap-2 border outline-none focus-visible:border-primary data-[state=open]:border-primary",
);

export interface TaskFormProps {
  /** The `<form>`'s id — the dialog's footer button submits it (`form=`). */
  formId: string;
  /** Where the card was asked for: the column, the board's tab and department. */
  defaults: NewTaskDefaults;
  /** The board's columns — the new card picks the one it lands in. */
  columns: readonly TaskColumnRead[];
  onCreate: (body: TaskCreate) => void;
  /** Whether the form can be sent now — the dialog's Create follows it. */
  onValidityChange?: (valid: boolean) => void;
}

/**
 * The "New task" form: title, description (markdown), the column it lands in
 * (Status), priority, dates, who sees it and which department it sits with,
 * its company (none = organization-wide), labels and assignees. An existing card is not edited here — its dialog
 * changes each of these in place. Enter saves (Shift+Enter breaks a
 * Description line).
 */
export function TaskForm({ formId, defaults, columns, onCreate, onValidityChange }: TaskFormProps) {
  // What the dialog opened with; a re-render with new defaults must not reset it.
  const [initial] = useState(defaults);
  const { namesOf, remember } = useAssigneeNames();
  const form = useForm<TaskBoardTaskFormValues>({
    resolver: zodResolver(taskBoardTaskFormSchema),
    defaultValues: newTaskFormValues(initial),
    mode: "onChange",
  });

  useEffect(() => {
    form.setFocus("title");
  }, [form]);

  // `mode: "onChange"` keeps `isValid` current with every keystroke.
  const { isValid } = form.formState;
  useEffect(() => {
    onValidityChange?.(isValid);
  }, [isValid, onValidityChange]);

  const onSubmit = form.handleSubmit((values) =>
    onCreate(
      defaults.related
        ? { ...taskCreateBody(values), related: defaults.related }
        : taskCreateBody(values),
    ),
  );

  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (isSaveKey(event)) {
      event.preventDefault();
      void onSubmit();
    }
  };

  const columnOptions = useMemo(
    () => columns.map((column) => ({ value: column.uuid, label: column.name })),
    [columns],
  );
  const startDate = form.watch("start_date");
  const companyUuid = form.watch("company_uuid");

  return (
    <Form {...form}>
      <form id={formId} onSubmit={onSubmit} onKeyDown={onKeyDown} className="flex flex-col gap-1.5">
        {/* Optional: empty = an organization-wide card every member sees. Preset to the
            one selected company (where a card used to land), shown even then so it can
            be switched to the organization. */}
        <CompanyField
          variant="floating"
          hideWhenSingle={false}
          allowNone
          noneLabel="Organization — everyone"
          className="min-w-0 flex-1 grid-cols-1"
        />
        <EditTextField control={form.control} name="title" label="Title" required />
        <EditTextareaField control={form.control} name="description" label="Description" />
        <EditFieldRow>
          {columnOptions.length > 0 ? (
            <EditSelectField
              control={form.control}
              name="column_uuid"
              label="Status"
              options={columnOptions}
            />
          ) : null}
          {/* The float-label select, with each priority behind its coloured flag —
              in the list and in the field — as the card's dialog draws it. */}
          <FormField
            control={form.control}
            name="priority"
            render={({ field }) => (
              <FormItem className="group relative min-w-0 flex-1 grid-cols-1">
                <FloatingLabel floated floatOnFocus={false} trailingIcon>
                  Priority
                </FloatingLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    className={cn(floatingFieldSelectClassName, floatingFieldFloatedPadding)}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_PRIORITIES.map((value) => (
                      <SelectItem key={value} value={value}>
                        <PriorityFlag priority={value} />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </EditFieldRow>
        <EditFieldRow>
          <EditDateField control={form.control} name="start_date" label="Start date" />
          <EditDateField
            control={form.control}
            name="due_date"
            label="Due date"
            min={startDate || undefined}
          />
        </EditFieldRow>
        <EditFieldRow>
          {/* Optional: a card may belong to no department. */}
          <FormField
            control={form.control}
            name="department_uuid"
            render={({ field }) => (
              <FormItem className="group relative min-w-0 flex-1 grid-cols-1">
                {/* Always floated: with no department picked the field reads "All departments". */}
                <FloatingLabel floated floatOnFocus={false} trailingIcon>
                  Department
                </FloatingLabel>
                <DepartmentSelector
                  includeAll
                  value={field.value || null}
                  onChange={(uuid) => field.onChange(uuid ?? "")}
                  className={cn(floatingFieldSelectClassName, floatingFieldFloatedPadding)}
                />
                <FormMessage />
              </FormItem>
            )}
          />
        </EditFieldRow>
        <EditFieldRow>
          <FormField
            control={form.control}
            name="labels"
            render={({ field }) => {
              const filled = field.value.length > 0;
              return (
                <FormItem className="group relative min-w-0 flex-1 grid-cols-1">
                  <FloatingLabel floated={filled} floatOnFocus={false} trailingIcon>
                    Labels
                  </FloatingLabel>
                  <LabelsPicker
                    value={field.value}
                    onChange={field.onChange}
                    useSuggestions={useTaskLabelSuggestions}
                    tags
                  >
                    <button
                      type="button"
                      aria-label={`Labels: ${filled ? field.value.join(", ") : "none"}. Change`}
                      // Grows with its tags: a second row of them makes the field taller
                      // instead of hiding them.
                      className={cn(
                        pickerFieldClass,
                        // 21 + 20 (a row of tags) + 7 + the 2px of border = the 50px of
                        // the fields beside it.
                        filled && "h-auto min-h-[50px] pt-[21px] pb-[7px] whitespace-normal",
                      )}
                    >
                      <span className="flex min-w-0 flex-1 flex-wrap gap-1">
                        {field.value.map((label) => (
                          // 20px, so one row of tags keeps the field at its 50px.
                          <LabelTag key={label} label={label} size="sm" className="h-5" />
                        ))}
                      </span>
                      <IconChevronDown className="shrink-0 text-label-secondary" aria-hidden />
                    </button>
                  </LabelsPicker>
                  <FormMessage />
                </FormItem>
              );
            }}
          />
          <FormField
            control={form.control}
            name="assignee_uuids"
            render={({ field }) => {
              const names = namesOf(field.value);
              const filled = names.length > 0;
              return (
                <FormItem className="group relative min-w-0 flex-1 grid-cols-1">
                  <FloatingLabel floated={filled} floatOnFocus={false} trailingIcon>
                    Assignees
                  </FloatingLabel>
                  <AssigneesPicker
                    staffOnly
                    live
                    // A company card takes only people who can reach the picked company.
                    companyUuid={companyUuid || null}
                    value={field.value}
                    onChange={field.onChange}
                    onPick={remember}
                  >
                    <button
                      type="button"
                      aria-label={`Assignees: ${filled ? names.join(", ") : "nobody"}. Change`}
                      className={cn(pickerFieldClass, filled && floatingFieldFloatedPadding)}
                    >
                      <span className="min-w-0 flex-1 truncate text-left">{names.join(", ")}</span>
                      <IconChevronDown className="shrink-0 text-label-secondary" aria-hidden />
                    </button>
                  </AssigneesPicker>
                  <FormMessage />
                </FormItem>
              );
            }}
          />
        </EditFieldRow>
      </form>
    </Form>
  );
}
