// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Driver events & coaching (handoff 10) — every key under
 * `safetyKeys.events(cid)`, so `useSafetyRealtime` (area `events`) and a
 * write's own `invalidateQueries({ queryKey: safetyEventKeys.root(cid) })`
 * reach the queue, the detail, the driver tab and the settings at once.
 */
export const safetyEventKeys = {
  root: (scopeKey: QueryScope) => safetyKeys.events(scopeKey),
  list: <TParams>(scopeKey: QueryScope, params: TParams) =>
    safetyKeys.list(scopeKey, "events", params),
  detail: (scopeKey: QueryScope, eventUuid: string) =>
    safetyKeys.detail(scopeKey, "events", eventUuid),
  driverList: <TParams>(scopeKey: QueryScope, driverUuid: string, params: TParams) =>
    safetyKeys.sub(scopeKey, "events", "driver", driverUuid, "list", params),
  driverSummary: (scopeKey: QueryScope, driverUuid: string, period: string) =>
    safetyKeys.sub(scopeKey, "events", "driver", driverUuid, "summary", period),
  settings: (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "events", "settings"),
  companyTimeZone: (scopeKey: QueryScope, companyUuid: string | null) =>
    safetyKeys.sub(scopeKey, "events", "company-zone", companyUuid),
  disciplineLadders: (scopeKey: QueryScope) =>
    safetyKeys.sub(scopeKey, "events", "discipline-ladders"),
  coachingList: <TParams>(scopeKey: QueryScope, params: TParams) =>
    safetyKeys.sub(scopeKey, "events", "coaching", "list", params),
  coachingDetail: (scopeKey: QueryScope, assignmentUuid: string) =>
    safetyKeys.sub(scopeKey, "events", "coaching", "detail", assignmentUuid),
  driverDiscipline: (scopeKey: QueryScope, driverUuid: string) =>
    safetyKeys.sub(scopeKey, "events", "driver", driverUuid, "discipline"),
  driverNotices: (scopeKey: QueryScope, driverUuid: string) =>
    safetyKeys.sub(scopeKey, "events", "driver", driverUuid, "notices"),
  driverCoachable: (scopeKey: QueryScope, driverUuid: string) =>
    safetyKeys.sub(scopeKey, "events", "driver", driverUuid, "coachable"),
  /** The driver's training history (`GET /safety/drivers/{uuid}/training`, handoff 15). */
  driverTraining: (scopeKey: QueryScope, driverUuid: string) =>
    safetyKeys.sub(scopeKey, "events", "driver", driverUuid, "training"),
  /** One company's active lessons — the Assign a lesson picker. */
  trainingLessons: (scopeKey: QueryScope, companyUuid: string | null) =>
    safetyKeys.sub(scopeKey, "events", "training-lessons", companyUuid),
};
