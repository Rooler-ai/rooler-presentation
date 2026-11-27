import type { HiringChangedSignal } from "@/shared/realtime/types";

/** More than 50 changes in one commit come as one signal: refetch everything hiring. */
export const BULK_HIRING_KIND = "hiring.bulk_changed";

export interface OpenCase {
  caseUuid: string;
  /** The person behind the case — a person's edit is filed under them, not the case. */
  personUuid?: string | null;
}

/**
 * Whether a `hiring.changed` signal is news for the open candidate page: a
 * bulk change, the case row itself, anything filed on the case (steps,
 * checks, consents, events, tasks… carry its `case_uuid`) or the person.
 */
export const signalTouchesCase = (signal: HiringChangedSignal, open: OpenCase): boolean =>
  signal.kind === BULK_HIRING_KIND ||
  signal.case_uuid === open.caseUuid ||
  signal.uuid === open.caseUuid ||
  (Boolean(open.personUuid) && signal.uuid === open.personUuid);

/**
 * The page's queries are `[...hrCandidatesKeys.all(scopeKey), <area>, <uuid>, …]`
 * — the case's (consents, screening, PEV…), the person's, or one record's
 * (an orientation form by event uuid). A key under `scope` that names any of
 * `uuids` is one of them.
 */
export const isCaseQueryKey = (
  queryKey: readonly unknown[],
  scope: readonly unknown[],
  uuids: ReadonlySet<string>,
): boolean =>
  scope.every((part, index) => queryKey[index] === part) &&
  queryKey.slice(scope.length).some((part) => typeof part === "string" && uuids.has(part));
