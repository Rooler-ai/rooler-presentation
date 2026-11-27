import { useQueries, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

// Deep import: the `entities/safety` barrel pulls the UI kit into vitest graphs.
import { safetyKeys } from "@/entities/safety/api";
import type { PayDecisionRead } from "@/shared/api/generated/models";
import {
  safetyPayDecisionsGetPayDecision,
  safetyPayDecisionsListPayDecisions,
} from "@/shared/api/generated/safety-pay-decisions/safety-pay-decisions";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";

/**
 * Money a pay decision wrote can't be edited or removed by hand (handoff 12
 * §7: `PATCH|DELETE …/compensations/{uuid}` → 409 "This charge was approved as
 * a pay decision. Reopen or reverse the decision…"). These hooks collect the
 * `compensation_uuid`s of the decisions the caller can read, so a list hides
 * Edit / Delete on those rows (`CompensationsSection`'s `lockedCompensationUuids`).
 * Without `pay_decision:read` the set is empty and the 409 still explains itself.
 */
const collect = (decisions: readonly (PayDecisionRead | undefined)[]): ReadonlySet<string> => {
  const uuids = new Set<string>();
  for (const decision of decisions) {
    if (decision?.compensation_uuid) uuids.add(decision.compensation_uuid);
  }
  return uuids;
};

/**
 * By decision: each `GET /safety/pay-decisions/{uuid}` (the inspection's
 * `pay_decisions` rows don't carry `compensation_uuid`). Same keys as the pay
 * decision dialog, so both share the cache and the `pay_decisions` realtime.
 */
export const useDecisionLockedCompensationsByUuid = (
  decisionUuids: readonly string[],
): ReadonlySet<string> => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  const results = useQueries({
    queries: decisionUuids.map((uuid) => ({
      queryKey: safetyKeys.detail(scopeKey, "pay_decisions", uuid),
      queryFn: () => safetyPayDecisionsGetPayDecision(uuid),
      enabled: Boolean(scopeKey) && canRead,
    })),
  });
  const data = results.map((result) => result.data);
  // `results` is a new array every render; key the memo on what it holds.
  const signature = data.map((decision) => decision?.compensation_uuid ?? "").join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `signature` stands for `data`.
  return useMemo(() => collect(data), [signature]);
};

const LIST_LIMIT = 100;

/** The queue (`GET /safety/pay-decisions`) under one `filters` JSON, as a locked set. */
const useLockedFromQueue = (filters: string, enabled: boolean): ReadonlySet<string> => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  const params = { filters, page: 1, limit: LIST_LIMIT };
  const query = useQuery({
    queryKey: safetyKeys.list(scopeKey, "pay_decisions", { locked: params }),
    queryFn: () => safetyPayDecisionsListPayDecisions(params),
    enabled: Boolean(scopeKey) && canRead && enabled,
  });
  return useMemo(() => collect(query.data?.items ?? []), [query.data]);
};

/**
 * By driver and kind: the queue filtered to those drivers' decisions of
 * `kind` — e.g. a claim's `damage_share` charges ("Send to payroll" records
 * one, handoff 12 §7). Decisions of the same driver on other records only add
 * uuids that aren't on this list.
 */
export const useDecisionLockedCompensationsByDriver = (
  driverUuids: readonly string[],
  kind: string,
): ReadonlySet<string> => {
  const drivers = useMemo(() => [...new Set(driverUuids)].sort(), [driverUuids]);
  return useLockedFromQueue(
    JSON.stringify({ kind: { $eq: kind }, "driver.uuid": { $in: drivers } }),
    drivers.length > 0,
  );
};

/**
 * By source record, for a record whose read carries no `pay_decisions` of its
 * own — a ticket, whose "Charge the driver" is itself an approved pay
 * decision, so every charge on it is locked. The queue filters by
 * `source_type` and the driver (`source_uuid` isn't filterable: 400), and
 * the record's own decisions are picked out of the answer.
 */
export const useDecisionLockedCompensationsBySource = (
  sourceType: string,
  sourceUuid: string | null | undefined,
  driverUuid: string | null | undefined,
): ReadonlySet<string> => {
  const scopeKey = useScopeKey();
  const canRead = useCan(PERMISSIONS.PAY_DECISION_READ);
  const params = {
    filters: JSON.stringify({
      source_type: { $eq: sourceType },
      "driver.uuid": { $eq: driverUuid ?? "" },
    }),
    page: 1,
    limit: LIST_LIMIT,
  };
  const query = useQuery({
    queryKey: safetyKeys.list(scopeKey, "pay_decisions", { locked: params }),
    queryFn: () => safetyPayDecisionsListPayDecisions(params),
    enabled: Boolean(scopeKey) && canRead && Boolean(sourceUuid) && Boolean(driverUuid),
  });
  return useMemo(
    () =>
      collect(
        (query.data?.items ?? []).filter(
          (decision) => decision.source_type === sourceType && decision.source_uuid === sourceUuid,
        ),
      ),
    [query.data, sourceType, sourceUuid],
  );
};
