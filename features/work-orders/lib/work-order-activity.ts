import type { OwnerActivityCategory } from "@/entities/event-log";

/**
 * The work order Activity tab's entry kinds, read off the event log's
 * `action` (the backend writes `create`, `update`, `approve`, `delete` on a
 * work order, `file_added` / `file_deleted` through the file manager, and
 * whatever the line items, the bill and the compensations add); the first
 * match wins, the last is the catch-all. Files before money: an uploaded
 * invoice is a file.
 */
export type WorkOrderActivityCategory = "files" | "money" | "lines" | "status" | "updates";

export const WORK_ORDER_ACTIVITY_CATEGORIES: readonly OwnerActivityCategory<WorkOrderActivityCategory>[] =
  [
    { key: "files", label: "Files", match: /file|document|upload|photo|attachment/ },
    { key: "money", label: "Bill and pay", match: /bill|invoice|payment|compensation|charge|cost/ },
    { key: "lines", label: "Line items", match: /line|item|part|labor|procedure/ },
    { key: "status", label: "Status", match: /approv|complet|cancel|status|reopen|delete|creat/ },
    { key: "updates", label: "Updates", match: null },
  ];
