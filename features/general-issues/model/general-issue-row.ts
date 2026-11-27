import type { CompanySummary, GeneralIssueListRead } from "@/shared/api/generated/models";

export interface GeneralIssueRow {
  uuid: string;
  reference: string | null;
  /** The owning company; `null` = an organization-level issue (the Company column reads "Organization"). */
  company: CompanySummary | null;
  title: string;
  description: string | null;
  status: string;
  priority: string | null;
  departmentName: string | null;
  assigneeName: string | null;
  taskTotal: number;
  taskDone: number;
  resolvedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Full source item — used to prefill a detail/edit view without a refetch. */
  raw: GeneralIssueListRead;
}

export function mapGeneralIssueToRow(i: GeneralIssueListRead): GeneralIssueRow {
  return {
    uuid: i.uuid,
    reference: i.reference ?? null,
    company: i.company ?? null,
    title: i.title,
    description: i.description ?? null,
    status: i.status,
    priority: i.priority ?? null,
    departmentName: i.assigned_department?.name ?? null,
    assigneeName: i.assignee?.full_name ?? null,
    taskTotal: i.task_total ?? 0,
    taskDone: i.task_done ?? 0,
    resolvedAt: i.resolved_at ?? null,
    closedAt: i.closed_at ?? null,
    createdAt: i.created_at,
    updatedAt: i.updated_at,
    raw: i,
  };
}
