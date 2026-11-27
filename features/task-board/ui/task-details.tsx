"use client";

import { useMemo, useState } from "react";

import { useDepartmentOptionsQuery } from "@/entities/department";
import { AssigneesPicker } from "@/entities/member";
import type {
  TaskColumnRead,
  TaskPriority,
  TaskRead,
  TaskUpdate,
} from "@/shared/api/generated/models";
import { reportError } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import {
  companyChoiceRows,
  useCompanySelection,
  useKnownAccessibleCompanies,
  type CompanyChoiceRow,
} from "@/shared/tenancy";
import { formatTaskDateTime } from "@/shared/lib/format";
import {
  assigneeNames,
  CompanyAvatar,
  CompanyBadge,
  ConfirmDialog,
  DateField,
  LabelsPicker,
  LabelTag,
  PriorityFlag,
  TASK_PRIORITIES,
  TaskPeopleAvatars,
  TaskPersonAvatar,
} from "@/shared/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconXClose } from "@/shared/ui/icons";
import {
  KanbanCardDialogLayout,
  KanbanCardDialogProperty as Property,
  KanbanCardDialogRailSection,
  KanbanCardDialogTextBlock,
  kanbanCardDialogEditableValueClass as editableValueClass,
  kanbanCardDialogRailFieldClass as railFieldClass,
} from "@/shared/ui/kanban-card-dialog";

import { taskBoardApi } from "../api/task-board";
import { useTaskLabelSuggestions } from "../hooks";
import {
  formatTaskDate,
  splitAssigneesByAccess,
  taskDue,
  type CompanyMoveSplit,
  type DueTone,
} from "../model";
import { InlineDescription, InlineTitle } from "./task-inline-text";
import { TaskTimeline } from "./task-timeline";
import { TaskWorkPanel } from "./task-work-panel";

/** The card's text that is edited in an editor of its own. */
export type TaskTextField = "title" | "description";

const DUE_TONE_CLASS: Record<DueTone, string> = {
  overdue: "text-accent-red",
  soon: "text-accent-orange",
  calm: "text-label-tertiary",
};

/** "No department": the card is on the shared board for everyone. */
const NO_DEPARTMENT = "__none__";

/** "No company": an organization-wide card, seen by every member under any selection. */
const ORGANIZATION = "__organization__";

function Person({ name, empty }: { name: string | null | undefined; empty: string }) {
  const trimmed = name?.trim();
  if (!trimmed) return <span className="text-label-secondary">{empty}</span>;
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <TaskPersonAvatar name={trimmed} />
      <span className="truncate">{trimmed}</span>
    </span>
  );
}

/** The card's assignees in one line: one by name, several as avatars + "first +N". */
function People({ names }: { names: string[] }) {
  if (names.length <= 1) return <Person name={names[0]} empty="Nobody yet" />;
  return (
    <span className="flex min-w-0 items-center gap-1.5" title={names.join(", ")}>
      <TaskPeopleAvatars names={names} />
      <span className="truncate">
        {names[0]} +{names.length - 1}
      </span>
    </span>
  );
}

/**
 * A date of the card, changed where it stands: the picker, and a cross that
 * clears it once it is set. `min` / `max` keep the due date from landing before
 * the start (the API refuses that).
 */
function DateProperty({
  name,
  value,
  onChange,
  min,
  max,
}: {
  /** "due date" / "start date" — for the placeholder and the clear button's name. */
  name: string;
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  min?: string;
  max?: string;
}) {
  return (
    <span className="flex min-w-0 items-center gap-1">
      {/* `min-w-0 flex-1`: the picker gives way to the cross instead of pushing it
          out of the card. */}
      <span className="min-w-0 flex-1">
        <DateField
          value={value ?? ""}
          onChange={(next) => onChange(next || null)}
          min={min}
          max={max}
          placeholder={`Set ${name}`}
          // Once a date is set the cross takes the calendar glyph's place — both
          // would leave no room for the date itself.
          iconPosition={value ? "none" : "end"}
          className={railFieldClass}
        />
      </span>
      {value ? (
        <button
          type="button"
          aria-label={`Clear ${name}`}
          title="Clear"
          onClick={() => onChange(null)}
          className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-lg text-label-tertiary hover:bg-surface-tertiary hover:text-label"
        >
          <IconXClose className="size-4" aria-hidden />
        </button>
      ) : null}
    </span>
  );
}

export interface TaskDetailsProps {
  task: TaskRead;
  /** The board's columns — Status moves the card between them. */
  columns: readonly TaskColumnRead[];
  /** `task:update`. Without it everything below is read-only. */
  canUpdate: boolean;
  /** The title or the description is open in its editor; `null` = neither. */
  editingText: TaskTextField | null;
  onEditingTextChange: (field: TaskTextField | null) => void;
  onMoveToColumn: (column: TaskColumnRead) => void;
  /**
   * Saves one change of the card. `shown` is how the card reads once it lands,
   * for what the payload names only by uuid (the department), so that shows at
   * once too.
   */
  onUpdate: (payload: TaskUpdate, shown?: Partial<TaskRead>) => void;
}

/**
 * A card as its dialog shows it, laid out like an issue tracker's — and edited
 * like one: nothing opens a separate form, each thing changes where it stands.
 * The main column on the left — the title, the description (markdown) and,
 * under them, a typed task's state, next steps and proposals (`TaskWorkPanel`)
 * and what happened to the card (the activity) — scrolls on its own.
 * The properties stay on the right: status (a column of the board), priority,
 * dates, assignees, labels, who sees it and its company.
 */
export function TaskDetails({
  task,
  columns,
  canUpdate,
  editingText,
  onEditingTextChange,
  onMoveToColumn,
  onUpdate,
}: TaskDetailsProps) {
  const { options: departments } = useDepartmentOptionsQuery();
  const selection = useCompanySelection();
  // `MeCompany` rows — typed as chooser rows so the name and logo render.
  const accessible: readonly CompanyChoiceRow[] | undefined = useKnownAccessibleCompanies();
  // The companies a card can move to: those of the current selection — a card moved
  // outside it would drop off the board on screen.
  const companies = useMemo(
    () => companyChoiceRows(selection, accessible ?? []),
    [selection, accessible],
  );
  const priority = task.priority ?? "medium";
  const labels = task.labels ?? [];
  const names = assigneeNames(task.assignees);
  // The backend's due state ("2 days overdue", "Due in 3 days") — never worked out here.
  const due = taskDue(task);

  const labelTags =
    labels.length > 0 ? (
      <span className="flex flex-wrap gap-1">
        {labels.map((label) => (
          <LabelTag key={label} label={label} size="sm" />
        ))}
      </span>
    ) : (
      <span className="text-label-secondary">{canUpdate ? "Add labels" : "None"}</span>
    );

  const setDepartment = (value: string) => {
    const department = departments.find((d) => d.uuid === value) ?? null;
    if ((department?.uuid ?? null) === (task.department?.uuid ?? null)) return;
    onUpdate({ department_uuid: department?.uuid ?? null }, { department });
  };

  /* A company move the backend would refuse (422) while an assignee cannot reach the
     new company: those people are named first and taken off in the same PATCH once
     the user agrees. Any member may sit on an organization-wide card, so moving to
     the organization never asks. A linked record outside the new company is still a
     422 — the update toast shows the backend's message and the card goes back. */
  const [checkingCompany, setCheckingCompany] = useState(false);
  const [pendingMove, setPendingMove] = useState<
    ({ company: CompanyChoiceRow } & CompanyMoveSplit) | null
  >(null);

  const moveToCompany = (company: CompanyChoiceRow | null, assignees?: CompanyMoveSplit["kept"]) =>
    onUpdate(
      {
        company_uuid: company?.uuid ?? null,
        ...(assignees ? { assignee_uuids: assignees.map((person) => person.uuid) } : {}),
      },
      {
        company: company ? { uuid: company.uuid, name: company.name ?? company.uuid } : null,
        ...(assignees ? { assignees } : {}),
      },
    );

  const setCompany = async (value: string) => {
    const company = companies.find((c) => c.uuid === value) ?? null;
    if ((company?.uuid ?? null) === (task.company?.uuid ?? null)) return;
    const assignees = task.assignees ?? [];
    if (!company || assignees.length === 0) {
      moveToCompany(company);
      return;
    }
    setCheckingCompany(true);
    try {
      const allowed = await taskBoardApi.usersWithCompanyAccess(
        company.uuid,
        assignees.map((person) => person.uuid),
      );
      const split = splitAssigneesByAccess(assignees, allowed);
      if (split.removed.length === 0) moveToCompany(company);
      else setPendingMove({ company, ...split });
    } catch (error) {
      // The check is a courtesy: without it the PATCH goes as is and the backend decides.
      reportError(error, { tags: { flow: "task_company_move" } });
      moveToCompany(company);
    } finally {
      setCheckingCompany(false);
    }
  };

  const removedNames = (pendingMove?.removed ?? []).map(
    (person) => person.full_name?.trim() || "Someone",
  );

  return (
    /* `KanbanCardDialogLayout`: from `md` up the main column scrolls on its own
       and the properties stay beside it; below `md` the two stack. The rail is in
       two parts with a rule between them: the card's own state, then who sees it
       and its history. */
    <>
      <KanbanCardDialogLayout
        rail={
          <>
            <KanbanCardDialogRailSection>
              <Property label="Status">
                {canUpdate ? (
                  /* Always the select, so the field never flips from text to a control
                 when the board's columns arrive. Until they do it holds the card's
                 own column and waits. */
                  <Select
                    value={task.column.uuid}
                    disabled={columns.length === 0}
                    onValueChange={(uuid) => {
                      const column = columns.find((c) => c.uuid === uuid);
                      if (column && column.uuid !== task.column.uuid) onMoveToColumn(column);
                    }}
                  >
                    <SelectTrigger aria-label="Status" className={railFieldClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {/* The card's own column stays listed even if the board no longer has it. */}
                      {columns.some((column) => column.uuid === task.column.uuid) ? null : (
                        <SelectItem value={task.column.uuid}>{task.column.name}</SelectItem>
                      )}
                      {columns.map((column) => (
                        <SelectItem key={column.uuid} value={column.uuid}>
                          {column.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  task.column.name
                )}
              </Property>
              <Property label="Priority">
                {canUpdate ? (
                  <Select
                    value={priority}
                    onValueChange={(value) => {
                      if (value !== priority) onUpdate({ priority: value as TaskPriority });
                    }}
                  >
                    <SelectTrigger aria-label="Priority" className={railFieldClass}>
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
                ) : (
                  <PriorityFlag priority={priority} />
                )}
              </Property>
              <Property label="Due" top={Boolean(due)}>
                <span className="flex flex-col gap-1">
                  {canUpdate ? (
                    <DateProperty
                      name="due date"
                      value={task.due_date}
                      min={task.start_date ?? undefined}
                      onChange={(dueDate) => onUpdate({ due_date: dueDate })}
                    />
                  ) : task.due_date ? (
                    formatTaskDate(task.due_date)
                  ) : (
                    <span className="text-label-secondary">No due date</span>
                  )}
                  {due ? (
                    <span className={cn("text-xs", DUE_TONE_CLASS[due.tone])}>{due.label}</span>
                  ) : null}
                </span>
              </Property>
              {canUpdate || task.start_date ? (
                <Property label="Start">
                  {canUpdate ? (
                    <DateProperty
                      name="start date"
                      value={task.start_date}
                      max={task.due_date ?? undefined}
                      onChange={(startDate) => onUpdate({ start_date: startDate })}
                    />
                  ) : (
                    formatTaskDate(task.start_date)
                  )}
                </Property>
              ) : null}
              <Property label="Company">
                {canUpdate ? (
                  <Select
                    value={task.company?.uuid ?? ORGANIZATION}
                    onValueChange={(value) => void setCompany(value)}
                    disabled={checkingCompany}
                  >
                    <SelectTrigger aria-label="Company" className={railFieldClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ORGANIZATION}>Organization — everyone</SelectItem>
                      {/* The card's own company stays listed even outside the selection. */}
                      {task.company && !companies.some((c) => c.uuid === task.company?.uuid) ? (
                        <SelectItem value={task.company.uuid}>
                          <CompanyBadge company={task.company} />
                        </SelectItem>
                      ) : null}
                      {companies.map((company) => (
                        <SelectItem key={company.uuid} value={company.uuid}>
                          <span className="flex min-w-0 items-center gap-2">
                            <CompanyAvatar company={company} />
                            <span className="truncate">{company.name?.trim() || company.uuid}</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <CompanyBadge company={task.company} empty="organization" />
                )}
              </Property>
              <Property label="Assignees">
                {canUpdate ? (
                  <AssigneesPicker
                    staffOnly
                    // A company card takes only people who can reach its company.
                    companyUuid={task.company?.uuid ?? null}
                    value={(task.assignees ?? []).map((person) => person.uuid)}
                    knownPeople={task.assignees ?? []}
                    onChange={(assigneeUuids) => onUpdate({ assignee_uuids: assigneeUuids })}
                  >
                    <button
                      type="button"
                      aria-label={`Assignees: ${names.join(", ") || "nobody"}. Change`}
                      className={editableValueClass}
                    >
                      <People names={names} />
                    </button>
                  </AssigneesPicker>
                ) : (
                  <People names={names} />
                )}
              </Property>
              <Property label="Labels" top>
                {canUpdate ? (
                  <LabelsPicker
                    value={labels}
                    onChange={(next) => onUpdate({ labels: next })}
                    useSuggestions={useTaskLabelSuggestions}
                    tags
                  >
                    <button
                      type="button"
                      aria-label={`Labels: ${labels.join(", ") || "none"}. Change`}
                      className={editableValueClass}
                    >
                      {labelTags}
                    </button>
                  </LabelsPicker>
                ) : (
                  labelTags
                )}
              </Property>
            </KanbanCardDialogRailSection>
            <KanbanCardDialogRailSection grow>
              <Property label="Department">
                {canUpdate ? (
                  <Select
                    value={task.department?.uuid ?? NO_DEPARTMENT}
                    onValueChange={setDepartment}
                  >
                    <SelectTrigger aria-label="Department" className={railFieldClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_DEPARTMENT}>Everyone</SelectItem>
                      {/* The card's own department stays listed even if it is inactive now. */}
                      {task.department &&
                      !departments.some((d) => d.uuid === task.department?.uuid) ? (
                        <SelectItem value={task.department.uuid}>{task.department.name}</SelectItem>
                      ) : null}
                      {departments.map((department) => (
                        <SelectItem key={department.uuid} value={department.uuid}>
                          {department.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  (task.department?.name ?? "Everyone")
                )}
              </Property>
              <Property label="Created by">
                <span className="flex h-8 items-center rounded-xl border border-line bg-surface px-1">
                  <Person name={task.created_by?.full_name} empty="—" />
                </span>
              </Property>
              <Property label="Created">{formatTaskDateTime(task.created_at)}</Property>
              {task.completed_at ? (
                <Property label="Completed">{formatTaskDateTime(task.completed_at)}</Property>
              ) : null}
            </KanbanCardDialogRailSection>
          </>
        }
      >
        {/* The card's text in one grey block, each in a field of its own (Figma 5143:80987). */}
        <KanbanCardDialogTextBlock>
          <InlineTitle
            value={task.title}
            canEdit={canUpdate}
            editing={editingText === "title"}
            onEditingChange={(editing) => onEditingTextChange(editing ? "title" : null)}
            onSave={(title) => onUpdate({ title })}
          />
          <InlineDescription
            value={task.description}
            canEdit={canUpdate}
            editing={editingText === "description"}
            onEditingChange={(editing) => onEditingTextChange(editing ? "description" : null)}
            onSave={(description) => onUpdate({ description: description || null })}
          />
        </KanbanCardDialogTextBlock>
        {/* A typed task's state, next steps and the agent's proposals. */}
        <TaskWorkPanel task={task} canUpdate={canUpdate} />
        <TaskTimeline taskUuid={task.uuid} />
      </KanbanCardDialogLayout>
      <ConfirmDialog
        open={pendingMove !== null}
        onOpenChange={(open) => {
          if (!open) setPendingMove(null);
        }}
        variant="default"
        title={`Move to ${pendingMove?.company.name?.trim() || "this company"}?`}
        description={`${removedNames.join(", ")} ${
          removedNames.length === 1 ? "has" : "have"
        } no access to ${pendingMove?.company.name?.trim() || "this company"} and will be removed from the task.`}
        confirmLabel="Move"
        onConfirm={() => {
          if (pendingMove) moveToCompany(pendingMove.company, pendingMove.kept);
          setPendingMove(null);
        }}
      />
    </>
  );
}
