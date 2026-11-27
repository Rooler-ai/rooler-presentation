import type { OwnerActivityCategory } from "@/entities/event-log";

/**
 * The truck Activity tab's filter chips: what a record is about, guessed from
 * its `action` (the event log carries no category of its own). First match
 * wins — "document_deleted" is a file, not a removal of the truck; the last
 * is the catch-all. The mapping itself is the shared event-log entity's.
 */
export type TruckActivityCategory = "assignments" | "status" | "files" | "updates";

export const TRUCK_ACTIVITY_CATEGORIES: readonly OwnerActivityCategory<TruckActivityCategory>[] = [
  { key: "assignments", label: "Assignments", match: /assign|driver|trailer|pair/ },
  { key: "status", label: "Status", match: /status|activat|deactivat|archiv|restor/ },
  { key: "files", label: "Files", match: /file|document|image|photo|upload|attachment/ },
  { key: "updates", label: "Updates", match: null },
];
