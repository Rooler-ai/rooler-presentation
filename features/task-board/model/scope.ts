import type { TaskBoardListTasksParams } from "@/shared/api/generated/models";
import { mergeFiltersJson, type FilterRule } from "@/shared/ui/query-filters";

/** `mine` = the caller's departments, `none` = company-wide cards, or one department's uuid. */
export type TaskBoardDepartment = "mine" | "none" | (string & {});

/**
 * The board narrowed by a card's company: `organization` = the organization-wide
 * cards only (no company), or one company's uuid. Absent = every card the
 * selection shows (organization-wide ones plus the selected companies').
 */
export type TaskBoardCompanyFilter = "organization" | (string & {});

/** The company filter as the API's `filters` clause — merged with the panel's rules. */
export function companyFilterClause(company: TaskBoardCompanyFilter | null): string | undefined {
  if (!company) return undefined;
  return JSON.stringify(
    company === "organization"
      ? { company: { $isnull: true } }
      : { "company.uuid": { $eq: company } },
  );
}

/**
 * The toolbar's due quick filters — a card's computed `due_bucket` (the API's
 * buckets are none | due | due_soon | overdue; the toolbar offers these two).
 */
export const TASK_DUE_FILTERS = ["overdue", "due_soon"] as const;
export type TaskBoardDueFilter = (typeof TASK_DUE_FILTERS)[number];

/** `?due=overdue|due_soon` — the toolbar's due quick filter. */
export const DUE_PARAM = "due";

/** The `?due=` value, or `null` when absent or unknown. */
export function parseDueParam(value: string | null | undefined): TaskBoardDueFilter | null {
  return TASK_DUE_FILTERS.includes(value as TaskBoardDueFilter)
    ? (value as TaskBoardDueFilter)
    : null;
}

/**
 * Fields the board drives through its own controls — the department
 * select, the company select, the Archived toggle, the due quick filters, the
 * columns themselves. Two controls over one filter would contradict each other,
 * so the query-config quick filters and the panel leave them out.
 */
export const BOARD_OWNED_FIELDS: ReadonlySet<string> = new Set([
  "column.uuid",
  "column.is_done",
  "column.category",
  "is_archived",
  "department",
  "department.uuid",
  "company",
  "company.uuid",
  "due_bucket",
]);

/** `filters` with the due bucket added (it wins over a `due_bucket` rule already there). */
function withDueBucket(
  filters: string | null,
  due: TaskBoardDueFilter | null | undefined,
): string | null {
  if (!due) return filters;
  return (
    mergeFiltersJson(filters ?? undefined, JSON.stringify({ due_bucket: { $eq: due } })) ?? null
  );
}

/**
 * The label a card Rooler made gets when its company has no admin to take it
 * (backend `NO_ONE_LABEL`, safety handoff 18 §2): no assignee, nobody sees it
 * unless they look. The toolbar's admin-only "No one gets this" chip filters by it.
 */
export const NO_ONE_GETS_THIS_LABEL = "no one gets this";

/**
 * The label the daily escalation scan puts on a department card nobody took
 * for a day, or one past its due date (backend handoff 24, "Escalation"). The
 * toolbar's "Escalated" chip filters by it.
 */
export const ESCALATED_LABEL = "escalated";

/** The id of the one `labels $in` rule the toolbar's label chips write. */
const QUICK_LABELS_RULE_ID = "quick-labels";

const isLabelsInRule = (rule: FilterRule) => rule.field === "labels" && rule.op === "$in";

/** A rule's values as a list — from the URL an array, typed by hand a comma string. */
const ruleValues = (rule: FilterRule): string[] =>
  (Array.isArray(rule.value) ? rule.value : String(rule.value).split(","))
    .map((value) => value.trim())
    .filter((value) => value !== "");

/** Whether the rules' `labels $in` rule holds this label — its toolbar chip is on. */
export const hasQuickLabel = (rules: readonly FilterRule[], label: string): boolean =>
  rules.some((rule) => isLabelsInRule(rule) && ruleValues(rule).includes(label));

/**
 * The rules with one label chip turned on or off. The chips share a single
 * `labels $in` rule (the URL holds one value per field and operator), so two
 * chips on show the cards that carry either label; each adds or removes only its
 * own label, and the rule goes when it is empty. A `labels $eq` rule from the
 * filter panel is left as it is; a panel-made `labels $in` is the same rule, and
 * the chips add to it.
 */
export function withQuickLabel(
  rules: readonly FilterRule[],
  label: string,
  on: boolean,
): FilterRule[] {
  const index = rules.findIndex(isLabelsInRule);
  const current = index >= 0 ? rules[index]! : undefined;
  const values = current ? ruleValues(current).filter((value) => value !== label) : [];
  if (on) values.push(label);
  const rest = rules.filter((_, i) => i !== index);
  if (values.length === 0) return rest;
  const rule: FilterRule = {
    id: current?.id ?? QUICK_LABELS_RULE_ID,
    field: "labels",
    op: "$in",
    value: values,
  };
  // The rule keeps its place, so the panel's rows do not jump.
  return index >= 0 ? rules.map((r, i) => (i === index ? rule : r)) : [...rest, rule];
}

/**
 * The toolbar's assignee toggles: "Assigned to me", or "Unassigned" — a
 * department's queue (`?department=<uuid>&assignee=unassigned`). One at a time.
 */
export const TASK_ASSIGNEE_FILTERS = ["me", "unassigned"] as const;
export type TaskBoardAssignee = (typeof TASK_ASSIGNEE_FILTERS)[number];

/** `?assignee=me|unassigned`. */
export const ASSIGNEE_PARAM = "assignee";

/** The `?assignee=` value, or `null` when absent or unknown. */
export function parseAssigneeParam(value: string | null | undefined): TaskBoardAssignee | null {
  return TASK_ASSIGNEE_FILTERS.includes(value as TaskBoardAssignee)
    ? (value as TaskBoardAssignee)
    : null;
}

/** How a column's cards are ordered: as arranged by hand, or urgent first. */
export type TaskBoardOrder = "position" | "priority";

/**
 * What the board shows — the same for the header (`GET /task-board`), every
 * column's cards (`GET /tasks`) and the totals. A plain object of primitives:
 * it is part of the query keys.
 */
export interface TaskBoardScope {
  /** `null` = every department. There is one board: every card is seen by everyone with `task:read`. */
  department: TaskBoardDepartment | null;
  /** "Assigned to me" / "Unassigned" (a department's queue); `null` = anyone's. */
  assignee: TaskBoardAssignee | null;
  includeArchived: boolean;
  /** The filter panel's rules, as the API's JSON string. */
  filters: string | null;
  search: string | null;
  order: TaskBoardOrder;
  /** The toolbar's due quick filter (`?due=`); absent / `null` = any due date. */
  dueBucket?: TaskBoardDueFilter | null;
}

/**
 * The `sort` of a column's cards. By priority, cards of one priority keep their
 * hand-made order, so the two views never disagree about those.
 */
export function columnSort(order: TaskBoardOrder): string {
  return order === "priority" ? "priority_rank:desc,position:asc" : "position:asc";
}

/** The scope as the list / board / totals query params (the order is not one — see `columnSort`). */
export function scopeParams(
  scope: TaskBoardScope,
): Pick<
  TaskBoardListTasksParams,
  "department" | "assignee" | "include_archived" | "filters" | "search"
> {
  return {
    department: scope.department,
    assignee: scope.assignee,
    include_archived: scope.includeArchived || undefined,
    filters: withDueBucket(scope.filters, scope.dueBucket),
    search: scope.search,
  };
}
