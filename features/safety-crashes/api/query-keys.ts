import type { QueryScope } from "@/shared/api/create-query-keys";
import type {
  CrashesListCompanyCrashesParams,
  TestRequirementRequest,
} from "@/shared/api/generated/models";
// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";

/**
 * The Crashes board's keys, all under `safetyKeys` so `useSafetyRealtime`
 * (`area = "crashes"` / `"disputes"`) and a write's own invalidation reach
 * them. The "Crashes that look not preventable" candidates are dispute
 * candidates: they live under the `disputes` root, which realtime refetches
 * on `area = "disputes"`.
 */
export const crashKeys = {
  root: (scopeKey: QueryScope) => safetyKeys.area(scopeKey, "crashes"),
  list: (scopeKey: QueryScope, params: CrashesListCompanyCrashesParams) =>
    safetyKeys.list(scopeKey, "crashes", params),
  summary: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "crashes", "summary"),
  register: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "crashes", "register"),
  detail: (scopeKey: QueryScope, crashUuid: string) =>
    safetyKeys.detail(scopeKey, "crashes", crashUuid),
  /** `GET /crashes/{uuid}/activity` (the Activity tab, BAC-565 handoff 39) — under the root, so every write and `area = "crashes"` refresh it. */
  activity: (scopeKey: QueryScope, crashUuid: string) =>
    safetyKeys.sub(scopeKey, "crashes", "activity", crashUuid),
  testRequirement: (scopeKey: QueryScope, body: TestRequirementRequest) =>
    safetyKeys.sub(scopeKey, "crashes", "test-requirement", body),
  /** The crash's open "Needs a person" card (`open_match_uuid`). */
  match: (scopeKey: QueryScope, matchUuid: string) =>
    safetyKeys.sub(scopeKey, "crashes", "match", matchUuid),
  candidates: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "disputes", "candidates", "crash"),
  /**
   * `GET /crashes/{uuid}/file` — the incident file view's own key
   * (`incidentFileKeys.byCrash`), so the rail's file owner and the Crash file
   * tab share one fetch.
   */
  file: (scopeKey: QueryScope, crashUuid: string) =>
    safetyKeys.sub(scopeKey, "incident_files", "crash", crashUuid),
  /** The crash's dispute (the Preventability panel), under `disputes` so a dispute write reaches it. */
  dispute: (scopeKey: QueryScope, crashUuid: string) =>
    safetyKeys.sub(scopeKey, "disputes", "crash-dispute", crashUuid),
  /**
   * The task board's cards linked to the crash (`related_owner_*`), read by
   * the Tasks tab's "Rooler checks nobody owns yet" to tell which checks
   * already have a card — under the root, so a crash write refreshes it.
   */
  tasks: (scopeKey: QueryScope, crashUuid: string) =>
    safetyKeys.sub(scopeKey, "crashes", "tasks", crashUuid),
};
