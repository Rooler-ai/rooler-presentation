"use client";

import { useMemo, type ReactNode } from "react";

import { useDepartmentOptionsQuery } from "@/entities/department";
import {
  companyChoiceRows,
  useCompanySelection,
  useKnownAccessibleCompanies,
  type CompanyChoiceRow,
} from "@/shared/tenancy";
import {
  ButtonsGroup,
  CompanyAvatar,
  ExpandableSearch,
  IconViewToggle,
  type IconViewToggleOption,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconGrid01, IconPlus, IconTable } from "@/shared/ui/icons";

import { useTaskCounts } from "../hooks";
import type {
  TaskBoardAssignee,
  TaskBoardCompanyFilter,
  TaskBoardDepartment,
  TaskBoardDueFilter,
  TaskBoardOrder,
  TaskBoardScope,
  TaskBoardView,
} from "../model";

/** The same icon switch as HR › Candidates' Table | Kanban. */
const VIEW_OPTIONS: readonly IconViewToggleOption<TaskBoardView>[] = [
  { value: "list", label: "List view", icon: IconTable },
  { value: "board", label: "Board view", icon: IconGrid01 },
];

const ALL_DEPARTMENTS = "__all__";
const ALL_COMPANIES = "__all__";

/** A cell of the toolbar's toggle group (Figma 5143:80147) — a checkbox and its label. */
function ToggleCell({
  checked,
  onCheckedChange,
  children,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-1.5 px-3.5 text-sm font-medium whitespace-nowrap text-label transition-colors hover:bg-surface">
      <Checkbox
        checked={checked}
        onCheckedChange={(state) => onCheckedChange(state === true)}
        className="border-line shadow-none"
      />
      {children}
    </label>
  );
}

export interface TaskBoardTabsProps {
  /** `null` = every department. */
  department: TaskBoardDepartment | null;
  onDepartmentChange: (department: TaskBoardDepartment | null) => void;
  /** `null` = every card the selection shows. */
  company: TaskBoardCompanyFilter | null;
  onCompanyChange: (company: TaskBoardCompanyFilter | null) => void;
}

/**
 * Which cards by company: all the selection shows (the organization-wide ones
 * plus the selected companies'), the organization-wide ones only, or one
 * company's. The companies offered are those of the current selection.
 */
function CompanyFilterSelect({
  value,
  onChange,
}: {
  value: TaskBoardCompanyFilter | null;
  onChange: (company: TaskBoardCompanyFilter | null) => void;
}) {
  const selection = useCompanySelection();
  // `MeCompany` rows — typed as chooser rows so the name and logo render.
  const accessible: readonly CompanyChoiceRow[] | undefined = useKnownAccessibleCompanies();
  const companies = companyChoiceRows(selection, accessible ?? []);

  return (
    <Select
      value={value ?? ALL_COMPANIES}
      onValueChange={(next) => onChange(next === ALL_COMPANIES ? null : next)}
    >
      <SelectTrigger
        className="h-9 w-48 rounded-[10px] border-line shadow-none"
        aria-label="Company"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_COMPANIES}>All companies</SelectItem>
        <SelectItem value="organization">Organization only</SelectItem>
        {companies.length > 0 ? <SelectSeparator /> : null}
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
  );
}

/**
 * The board's own row above the toolbar: which cards by department (all, my
 * departments, one department, or the cards that belong to none) and the
 * company filter. There is one board — every card is seen by everyone with
 * `task:read`; "Assigned to me" in the toolbar is the way to one's own cards.
 */
export function TaskBoardTabs({
  department,
  onDepartmentChange,
  company,
  onCompanyChange,
}: TaskBoardTabsProps) {
  const { options: departments } = useDepartmentOptionsQuery();

  return (
    <div className="flex items-center gap-2">
      <Select
        value={department ?? ALL_DEPARTMENTS}
        onValueChange={(value) => onDepartmentChange(value === ALL_DEPARTMENTS ? null : value)}
      >
        <SelectTrigger
          className="h-9 w-48 rounded-[10px] border-line shadow-none"
          aria-label="Department"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_DEPARTMENTS}>All departments</SelectItem>
          <SelectItem value="mine">My departments</SelectItem>
          <SelectItem value="none">No department</SelectItem>
          {departments.length > 0 ? <SelectSeparator /> : null}
          {departments.map((d) => (
            <SelectItem key={d.uuid} value={d.uuid}>
              {d.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <CompanyFilterSelect value={company} onChange={onCompanyChange} />
    </div>
  );
}

const DUE_FILTERS: readonly { value: TaskBoardDueFilter; label: string }[] = [
  { value: "overdue", label: "Overdue" },
  { value: "due_soon", label: "Due soon" },
];

export interface TaskBoardDueFilterProps {
  /** The board's scope — counted without its own due filter, so both numbers stay meaningful. */
  scope: TaskBoardScope;
  /** `?due=`; `null` = any due date. */
  value: TaskBoardDueFilter | null;
  onChange: (due: TaskBoardDueFilter | null) => void;
}

/**
 * "Overdue · N" / "Due soon · N": toggles over the cards' `due_bucket`, counted
 * by `GET /tasks/counts?group_by=due_bucket` under the rest of the scope. One
 * at a time — picking the other switches to it, picking the active one clears it.
 */
function DueFilterCells({ scope, value, onChange }: TaskBoardDueFilterProps) {
  const countScope = useMemo<TaskBoardScope>(() => ({ ...scope, dueBucket: null }), [scope]);
  const { data } = useTaskCounts(countScope, "due_bucket");
  return (
    <>
      {DUE_FILTERS.map((filter) => {
        const count = data?.counts[filter.value];
        return (
          <ToggleCell
            key={filter.value}
            checked={value === filter.value}
            onCheckedChange={(on) => onChange(on ? filter.value : null)}
          >
            {filter.label}
            {data ? (
              <span
                className={
                  filter.value === "overdue" && (count ?? 0) > 0
                    ? "text-accent-red"
                    : "text-label-secondary"
                }
              >
                · {count ?? 0}
              </span>
            ) : null}
          </ToggleCell>
        );
      })}
    </>
  );
}

/** A toolbar toggle's state and its setter. */
export interface TaskBoardToggle {
  checked: boolean;
  onCheckedChange: (on: boolean) => void;
}

export interface TaskBoardToolbarProps {
  /** "Assigned to me" / "Unassigned" (`?assignee=`); `null` = anyone's. */
  assignee: TaskBoardAssignee | null;
  onAssigneeChange: (assignee: TaskBoardAssignee | null) => void;
  includeArchived: boolean;
  onIncludeArchivedChange: (on: boolean) => void;
  search: string;
  onSearchChange: (search: string) => void;
  order: TaskBoardOrder;
  onOrderChange: (order: TaskBoardOrder) => void;
  /** The query-config quick filters and the filter panel's button. */
  filters: ReactNode;
  /** Omitted without `task:create`. */
  onNewTask?: () => void;
  /** The due quick filters (`?due=`); omitted = not shown. */
  due?: TaskBoardDueFilterProps;
  /** "Escalated": the cards the escalation scan labelled `escalated`. Omitted = not shown. */
  escalated?: TaskBoardToggle;
  /**
   * "No one gets this": the cards Rooler made that found no admin to take them
   * (label `no one gets this`). Admins only; omitted = not shown.
   */
  noOneGetsThis?: TaskBoardToggle;
  /** Board | List (`?view=`); omitted = no switch. Every other control applies to both. */
  view?: { value: TaskBoardView; onChange: (view: TaskBoardView) => void };
}

/**
 * The board's toolbar: on the left the List | Board icon switch, then the "Assigned to me" / "Unassigned" (one at
 * a time) / "Archived" / "By priority" (every column urgent first instead of the
 * hand-made order) / "Overdue · N" / "Due soon · N" / "Escalated" / "No one gets
 * this" (admins) group,
 * on the right search, the filters and New task.
 */
export function TaskBoardToolbar({
  assignee,
  onAssigneeChange,
  includeArchived,
  onIncludeArchivedChange,
  search,
  onSearchChange,
  order,
  onOrderChange,
  filters,
  onNewTask,
  due,
  escalated,
  noOneGetsThis,
  view,
}: TaskBoardToolbarProps) {
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex max-w-full min-w-0 items-center gap-2">
        {view ? (
          <IconViewToggle
            ariaLabel="Task board view"
            value={view.value}
            onChange={view.onChange}
            options={VIEW_OPTIONS}
          />
        ) : null}
        {/* Scrolls sideways where the window is too narrow for the three. */}
        <div className="max-w-full min-w-0 overflow-x-auto">
          <ButtonsGroup className="w-max bg-surface-secondary">
            <ToggleCell
              checked={assignee === "me"}
              onCheckedChange={(on) => onAssigneeChange(on ? "me" : null)}
            >
              Assigned to me
            </ToggleCell>
            <ToggleCell
              checked={assignee === "unassigned"}
              onCheckedChange={(on) => onAssigneeChange(on ? "unassigned" : null)}
            >
              Unassigned
            </ToggleCell>
            <ToggleCell checked={includeArchived} onCheckedChange={onIncludeArchivedChange}>
              Archived
            </ToggleCell>
            <ToggleCell
              checked={order === "priority"}
              onCheckedChange={(on) => onOrderChange(on ? "priority" : "position")}
            >
              By priority
            </ToggleCell>
            {due ? <DueFilterCells {...due} /> : null}
            {escalated ? (
              <ToggleCell checked={escalated.checked} onCheckedChange={escalated.onCheckedChange}>
                Escalated
              </ToggleCell>
            ) : null}
            {noOneGetsThis ? (
              <ToggleCell
                checked={noOneGetsThis.checked}
                onCheckedChange={noOneGetsThis.onCheckedChange}
              >
                No one gets this
              </ToggleCell>
            ) : null}
          </ButtonsGroup>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">
        {/* Always open: a search that collapses on blur shifts the buttons next to
            it, and the click that took the focus away then lands on nothing. */}
        <ExpandableSearch
          alwaysOpen
          value={search}
          onChange={onSearchChange}
          placeholder="Search tasks…"
          className="h-9 rounded-[10px] border-line shadow-none md:w-60"
        />
        {filters}
        {onNewTask ? (
          <Button
            className="h-9 cursor-pointer rounded-[10px] px-4 shadow-none"
            onClick={onNewTask}
          >
            <IconPlus className="mr-1.5 size-4" aria-hidden />
            New task
          </Button>
        ) : null}
      </div>
    </div>
  );
}
