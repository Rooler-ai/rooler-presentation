// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { QueryScope } from "@/shared/api/create-query-keys";
import type { ClaimsListIncidentFilesParams } from "@/shared/api/generated/models";

/**
 * Safety › Incident files' list keys, under the `incident_files` root, so
 * `useSafetyRealtime` and every file write (`incidentFileWriteKeys`) refresh it.
 */
export const incidentFileListKeys = {
  /** `GET /safety/incident-files` — one entry per state, search, filters and sort. */
  list: (scopeKey: QueryScope, params: ClaimsListIncidentFilesParams) =>
    safetyKeys.list(scopeKey, "incident_files", params),
};
