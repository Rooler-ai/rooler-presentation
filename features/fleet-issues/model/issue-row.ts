import { formatIssueDate } from "../lib/formatters";
import type { CompanySummary } from "@/shared/api/generated/models";

import type { DisplayStatus, IssueListRead, IssueStatus } from "./types";

/** Flat row for the Issues board table. */
export interface IssueRow {
  id: string;
  issueNumber: string;
  /** The owning company — the Company column / card badge under a several-company selection. */
  company: CompanySummary | null;
  /** "Truck" / "Trailer" / "—" — derived from the linked entity. */
  type: string;
  name: string;
  dueDate: string;
  truckNumber: string;
  trailerNumber: string;
  /** Raw display status for the chip (null when not computed). */
  displayStatus: DisplayStatus | null;
  procedureName: string;
  createdAt: string;
  /** Assignee — the assigned user (`assignee`). */
  assigneeName: string;
  status: IssueStatus;
  isArchived: boolean;
  taskTotal: number;
  taskDone: number;
}

export function mapApiIssueToRow(issue: IssueListRead): IssueRow {
  const type = issue.truck ? "Truck" : issue.trailer ? "Trailer" : "—";
  const procedureName = issue.procedure?.name ?? issue.procedure_category?.name ?? "—";

  return {
    id: issue.uuid,
    issueNumber: issue.issue_number != null ? `#${issue.issue_number}` : "—",
    company: issue.company ?? null,
    type,
    name: issue.title ?? "—",
    dueDate: formatIssueDate(issue.due_date),
    truckNumber: issue.truck?.truck_number ?? "—",
    trailerNumber: issue.trailer?.trailer_number ?? "—",
    displayStatus: issue.display_status ?? null,
    procedureName,
    createdAt: formatIssueDate(issue.created_at),
    assigneeName: issue.assignee?.full_name ?? "—",
    status: issue.status,
    isArchived: issue.is_archived ?? false,
    taskTotal: issue.task_total ?? 0,
    taskDone: issue.task_done ?? 0,
  };
}
