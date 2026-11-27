// Deep import: the `entities/safety` barrel pulls the UI kit and its auth hooks (`next/server`) into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * These records ride the `citations` Safety area on `safety:company-{id}`
 * (handoff safety 14, "Realtime"), so `useSafetyRealtime` refetches this root
 * with the rest of the area; `useLicenseHoldsRealtime` also refetches it by
 * kind.
 */
const root = (scopeKey: QueryScope) => safetyKeys.sub(scopeKey, "citations", "license_holds");

/**
 * Safety › License holds — conviction notices / license actions (§2) and CDL
 * disqualifications (§3). One root, so a write or a realtime signal refetches
 * both tabs and the open record at once (a confirmed disqualification can
 * move a notice's hold and the other way round).
 */
export const licenseHoldKeys = {
  root,
  notices: (scopeKey: QueryScope) => [...root(scopeKey), "notices"] as const,
  noticeList: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...root(scopeKey), "notices", "list", params] as const,
  notice: (scopeKey: QueryScope, noticeUuid: string) =>
    [...root(scopeKey), "notices", "detail", noticeUuid] as const,
  disqualifications: (scopeKey: QueryScope) => [...root(scopeKey), "disqualifications"] as const,
  disqualificationList: <TParams>(scopeKey: QueryScope, params: TParams) =>
    [...root(scopeKey), "disqualifications", "list", params] as const,
  disqualification: (scopeKey: QueryScope, disqualificationUuid: string) =>
    [...root(scopeKey), "disqualifications", "detail", disqualificationUuid] as const,
};
