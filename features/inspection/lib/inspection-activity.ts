import type { OwnerActivityCategory } from "@/entities/event-log";

/**
 * The inspection Activity tab's entry kinds (each picks the entry's glyph; no
 * filter chips, as on the claim), read off the event log's `action` (first
 * match wins, the last is the catch-all). The backend's
 * inspection actions: `repairs_certified` (the signature — before Repairs,
 * which would take it), `violation_repaired`, `returned_to_state`,
 * `violation_added` / `_updated`, `dataqs_draft_created` /
 * `dataqs_request_updated`, `report_uploaded`; `create`, `update`, `delete`,
 * `inspection_marked_ours` and `fmcsa_corrected` are Updates.
 */
export type InspectionActivityCategory =
  "signature" | "repairs" | "state" | "violations" | "dataqs" | "files" | "updates";

export const INSPECTION_ACTIVITY_CATEGORIES: readonly OwnerActivityCategory<InspectionActivityCategory>[] =
  [
    { key: "signature", label: "Signature", match: /certif/ },
    { key: "repairs", label: "Repairs", match: /repair/ },
    { key: "state", label: "State", match: /return/ },
    { key: "violations", label: "Violations", match: /violation/ },
    { key: "dataqs", label: "DataQs", match: /dataqs|dispute/ },
    { key: "files", label: "Files", match: /upload|file|document/ },
    { key: "updates", label: "Updates", match: null },
  ];
