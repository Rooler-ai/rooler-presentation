import {
  formatDate,
  formatDaysUntilDue,
  formatMiles,
  formatMilesUntilDue,
} from "../lib/formatters";
import type { CompanySummary } from "@/shared/api/generated/models";

import type { DisplayStatus, MaintenanceListRead } from "./types";

/** Flat row for the Maintenance table. */
export interface MaintenanceRow {
  id: string;
  number: string;
  /** The owning company — the Company column / calendar badge under a several-company selection. */
  company: CompanySummary | null;
  /** "Truck" / "Trailer" / "—". */
  type: string;
  title: string;
  truckNumber: string;
  trailerNumber: string;
  procedureName: string;
  nextDueDate: string;
  daysUntilDue: string;
  nextDueMiles: string;
  milesUntilDue: string;
  displayStatus: DisplayStatus | null;
  assigneeName: string;
  departmentName: string;
  lastServiceDate: string;
  isActive: boolean;
  isArchived: boolean;
  isRecurring: boolean;
  taskTotal: number;
  taskDone: number;
}

export function mapApiMaintenanceToRow(m: MaintenanceListRead): MaintenanceRow {
  const type = m.truck ? "Truck" : m.trailer ? "Trailer" : "—";
  return {
    id: m.uuid,
    number: m.maintenance_number != null ? `#${m.maintenance_number}` : "—",
    company: m.company ?? null,
    type,
    title: m.title ?? "—",
    truckNumber: m.truck?.truck_number ?? "—",
    trailerNumber: m.trailer?.trailer_number ?? "—",
    procedureName: m.procedure?.name ?? m.procedure_category?.name ?? "—",
    nextDueDate: formatDate(m.next_due_date),
    daysUntilDue: formatDaysUntilDue(m.days_until_due),
    nextDueMiles: formatMiles(m.next_due_miles),
    milesUntilDue: formatMilesUntilDue(m.miles_until_due),
    displayStatus: m.display_status ?? null,
    assigneeName: m.assignee?.full_name ?? "—",
    departmentName: m.department?.name ?? "—",
    lastServiceDate: formatDate(m.last_service?.completed_at),
    isActive: m.is_active ?? true,
    isArchived: m.is_archived ?? false,
    isRecurring: m.is_recurring ?? false,
    taskTotal: m.task_total ?? 0,
    taskDone: m.task_done ?? 0,
  };
}
