import { safetyKeys } from "@/entities/safety";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * The incident file's query keys, all under the `incident_files` Safety root so
 * `useSafetyRealtime` and every write's invalidation reach them.
 */
export const incidentFileKeys = {
  /** `GET /incident-files/{uuid}`. */
  byUuid: (scopeKey: QueryScope, fileUuid: string) =>
    safetyKeys.detail(scopeKey, "incident_files", fileUuid),
  /** `GET /crashes/{uuid}/file` — the same payload, keyed by the crash. */
  byCrash: (scopeKey: QueryScope, crashUuid: string) =>
    safetyKeys.sub(scopeKey, "incident_files", "crash", crashUuid),
  /** `GET /claims/workflow-templates?incident_file_uuid=` — the "Add a matter" kinds. */
  templates: (scopeKey: QueryScope, fileUuid: string) =>
    safetyKeys.sub(scopeKey, "incident_files", "workflow-templates", fileUuid),
  /**
   * `GET /claims/{uuid}` for a matter's loss-of-use box — the claim page's own
   * key, so the two share one cached `ClaimDetailRead`.
   */
  claim: (scopeKey: QueryScope, claimUuid: string) =>
    safetyKeys.detail(scopeKey, "claims", claimUuid),
  /** `GET /safety/incident-files/{uuid}/driver-share` (handoff 12 §6, pay_decision:read). */
  driverShare: (scopeKey: QueryScope, fileUuid: string) =>
    safetyKeys.sub(scopeKey, "incident_files", "driver-share", fileUuid),
};

/** What a write to a file moves: the file, its claims, the hold and the tab badges. */
export const incidentFileWriteKeys = (scopeKey: QueryScope) => [
  safetyKeys.area(scopeKey, "incident_files"),
  safetyKeys.area(scopeKey, "claims"),
  safetyKeys.area(scopeKey, "legal_hold"),
  safetyKeys.summary(scopeKey),
];
