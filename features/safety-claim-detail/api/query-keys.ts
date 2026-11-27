// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { QueryScope } from "@/shared/api/create-query-keys";

import type { ActivityGroup } from "../lib/claim-labels";

/**
 * One claim's keys, all under `safetyKeys.detail(cid, "claims", uuid)` so the
 * Safety realtime handler (area "claims") and a write's own invalidation of
 * the area reach them.
 */
export const claimDetailKeys = {
  detail: (scopeKey: QueryScope, uuid: string) => safetyKeys.detail(scopeKey, "claims", uuid),
  tasks: (scopeKey: QueryScope, uuid: string) =>
    [...claimDetailKeys.detail(scopeKey, uuid), "tasks"] as const,
  activities: (scopeKey: QueryScope, uuid: string, group: ActivityGroup) =>
    [...claimDetailKeys.detail(scopeKey, uuid), "activities", group] as const,
  injury: (scopeKey: QueryScope, uuid: string) =>
    [...claimDetailKeys.detail(scopeKey, uuid), "injury"] as const,
  /** `GET /claims/{uuid}/overview` — the Main tab's backend-worded blocks. */
  overview: (scopeKey: QueryScope, uuid: string) =>
    [...claimDetailKeys.detail(scopeKey, uuid), "overview"] as const,
  /** `GET /claims/{uuid}/injury/back-to-driving`. */
  backToDriving: (scopeKey: QueryScope, uuid: string) =>
    [...claimDetailKeys.detail(scopeKey, uuid), "back-to-driving"] as const,
  /**
   * `GET /safety/incident-files/{uuid}/driver-share` — the file page's own key
   * (`incidentFileKeys.driverShare`), so the two share one cached read.
   */
  fileDriverShare: (scopeKey: QueryScope, fileUuid: string) =>
    safetyKeys.sub(scopeKey, "incident_files", "driver-share", fileUuid),
  /** `GET …/recovery-demand` — under the detail, so every claim write refreshes it. */
  recoveryDemand: (scopeKey: QueryScope, uuid: string) =>
    [...claimDetailKeys.detail(scopeKey, uuid), "recovery_demand"] as const,
  /** `GET …/recovery-demand/letter` — a sent version, or `"draft"` for the update's preview. */
  recoveryLetter: (scopeKey: QueryScope, uuid: string, version: number | "draft") =>
    [...claimDetailKeys.detail(scopeKey, uuid), "recovery_letter", version] as const,
  /** `GET …/recovery-items/lost-load-suggestion` for one load. */
  lostLoadSuggestion: (scopeKey: QueryScope, uuid: string, loadUuid: string) =>
    [...claimDetailKeys.detail(scopeKey, uuid), "lost_load_suggestion", loadUuid] as const,
  /**
   * The claim's incident file (`GET /incident-files/{uuid}`) — the file page's
   * own key, so the two share one cached `IncidentFileRead` and the
   * `incident_files` realtime reaches it.
   */
  incidentFile: (scopeKey: QueryScope, fileUuid: string) =>
    safetyKeys.detail(scopeKey, "incident_files", fileUuid),
  /** The company's insurance policies (`/claims/insurance-policies`). */
  policies: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "claims", "insurance_policies"),
};
