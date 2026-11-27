import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("inspections");

export const inspectionsKeys = {
  ...base,
  list: (scopeKey: QueryScope, params: Record<string, unknown> = {}) => base.list(scopeKey, params),
  /** One inspection's event log (the Activity tab) — under the root, so every write refreshes it. */
  activity: (scopeKey: QueryScope, inspectionUuid: string) =>
    base.sub(scopeKey, "activity", inspectionUuid),
  violations: (scopeKey: QueryScope, inspectionUuid: string) =>
    base.sub(scopeKey, "violations", inspectionUuid),
  /** §36 close-out of one inspection (repairs, sign-off, state return) — derived on every read. */
  closeOut: (scopeKey: QueryScope, inspectionUuid: string) =>
    base.sub(scopeKey, "close-out", inspectionUuid),
  /** The work orders that could be one violation's repair (the "From a work order" picker). */
  repairWorkOrders: (scopeKey: QueryScope, inspectionUuid: string, violationUuid: string) =>
    base.sub(scopeKey, "repair-work-orders", inspectionUuid, violationUuid),
  /** Who may sign repairs (`inspection:certify_repairs`). */
  repairSigners: (scopeKey: QueryScope) => base.sub(scopeKey, "repair-signers"),
  /** The company's per-state answers: does the state ask for the signed report back? */
  returnPolicies: (scopeKey: QueryScope) => base.sub(scopeKey, "return-policies"),
  /** A truck's inspection summary (cards, open OOS, open close-outs). */
  truckSummary: (scopeKey: QueryScope, truckUuid: string) =>
    base.sub(scopeKey, "truck-summary", truckUuid),
  /** Every driver's tab — the prefix a write that changes the rows refetches. */
  driverTabs: (scopeKey: QueryScope) => base.sub(scopeKey, "driver-tab"),
  /** §33 driver tab — one combined read (rows, cards, open matches, crashes, score). */
  driverTab: (scopeKey: QueryScope, driverUuid: string, params: Record<string, unknown> = {}) =>
    base.sub(scopeKey, "driver-tab", driverUuid, params),
  /** "Needs a person" cards. */
  matches: (scopeKey: QueryScope, params: Record<string, unknown>) =>
    base.sub(scopeKey, "matches", "list", params),
  /** Every inspection's DataQs request list. */
  dataqsLists: (scopeKey: QueryScope) => base.sub(scopeKey, "dataqs"),
  /** §33 DataQs requests drafted for one inspection, newest first. */
  dataqs: (scopeKey: QueryScope, inspectionUuid: string) =>
    base.sub(scopeKey, "dataqs", inspectionUuid),
  /** One DataQs request (the draft, its evidence, where it stands). */
  dataqsRequest: (scopeKey: QueryScope, requestUuid: string) =>
    base.sub(scopeKey, "dataqs-request", requestUuid),
};
