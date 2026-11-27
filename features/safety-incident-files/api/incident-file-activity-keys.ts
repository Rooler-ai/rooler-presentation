import { safetyKeys } from "@/entities/safety";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * The file's Activity tab (`GET /incident-files/{uuid}/activities`, handoff 44 §2).
 * Under the `incident_files` Safety root, so realtime and `incidentFileWriteKeys`
 * refresh it with the file.
 */
export const incidentFileActivityKeys = {
  /** Every chip's list of one file. */
  all: (scopeKey: QueryScope, fileUuid: string) =>
    safetyKeys.sub(scopeKey, "incident_files", "activities", fileUuid),
  /** One chip's pages. */
  list: (scopeKey: QueryScope, fileUuid: string, category: string) =>
    safetyKeys.sub(scopeKey, "incident_files", "activities", fileUuid, category),
};
