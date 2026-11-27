import type { FilterFieldOption } from "@/shared/ui/query-filters";
import type { SortFieldMap } from "@/shared/ui/data-grid-table/server-sorting";

/**
 * Label overrides, keyed by query-config path — only where the backend's
 * generic name would not read the way this board's own columns do. Which
 * fields exist is NOT here: that comes from `query-config`, so a field the
 * backend adds shows up on its own.
 */
export const SCHEDULE_FILTER_LABELS: Record<string, string> = {
  is_active: "Active",
  schedule_type: "Cadence",
  "assistant.uuid": "Call type",
  next_run_at: "Next run",
  last_run_at: "Last run",
  runs_count: "Runs",
  created_at: "Created",
};

export const SCHEDULE_FILTER_OPTIONS: Record<string, FilterFieldOption[]> = {
  schedule_type: [
    { value: "daily", label: "Daily" },
    { value: "weekly", label: "Weekly" },
  ],
};

/** Column id → backend sort field. */
export const SCHEDULE_SORT_FIELDS: SortFieldMap = {
  name: "name",
  isActive: "is_active",
  nextRunAt: "next_run_at",
  lastRunAt: "last_run_at",
  runsCount: "runs_count",
};

export const DEFAULT_SCHEDULES_SORT = "next_run_at:asc";
