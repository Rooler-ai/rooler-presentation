import type { TaskCreate } from "@/shared/api/generated/models";
import type { TaskBoardTaskFormValues } from "@/shared/schemas";

/** What the "New task" form opens with — where the card was asked for. */
export interface NewTaskDefaults {
  /** The column whose "Create" was pressed; `null` = the leftmost. */
  columnUuid: string | null;
  /** The department the board is narrowed to, so the card shows where it was made. */
  departmentUuid: string | null;
  /** A record's Tasks tab: the card is linked to that record. */
  related?: { owner_type: string; owner_uuid: string } | null;
  /** The record's company — a linked card must be in it (the backend checks). */
  companyUuid?: string | null;
}

/** The "New task" form's starting values: a blank card where it was asked for. */
export function newTaskFormValues(defaults: NewTaskDefaults): TaskBoardTaskFormValues {
  return {
    title: "",
    description: "",
    column_uuid: defaults.columnUuid ?? "",
    labels: [],
    assignee_uuids: [],
    priority: "medium",
    start_date: "",
    due_date: "",
    department_uuid: defaults.departmentUuid ?? "",
    // The form's company field presets the one selected company; "" = organization-wide.
    // A record's card starts in the record's company.
    company_uuid: defaults.companyUuid ?? "",
  };
}

/**
 * The create body. No column picked → the API puts the card in the leftmost
 * one. No department → a card that belongs to none. No company → an organization-wide
 * card: the backend never defaults it to the selected company.
 */
export function taskCreateBody(values: TaskBoardTaskFormValues): TaskCreate {
  return {
    title: values.title,
    description: values.description || null,
    column_uuid: values.column_uuid || null,
    labels: values.labels,
    assignee_uuids: values.assignee_uuids,
    priority: values.priority,
    start_date: values.start_date || null,
    due_date: values.due_date || null,
    department_uuid: values.department_uuid || null,
    company_uuid: values.company_uuid || null,
  };
}
