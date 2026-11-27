import type { QueryClient, QueryKey } from "@tanstack/react-query";

import type { QueryScope } from "@/shared/api/create-query-keys";
import type { SafetyChangedEvent } from "@/shared/realtime/types";

import { fleetInsuranceKeys } from "../api/query-keys";
import { outsideInsuranceKeys } from "../lib/outside-keys";

/** The `safety.changed` area insurance changes arrive under (backend answer 5). */
export const INSURANCE_AREA = "insurance";

/** A commit touching more than 50 records in one area sends this one message instead. */
const BULK_KIND = "safety.bulk_changed";

/** The day liability ends with trucks on a load, each load's dispatcher gets a task-board card. */
const LIABILITY_ENDED_KIND = "insurance_policy.liability_ended";

/**
 * The whole task board under this scope. A raw prefix because FSD forbids
 * importing the task-board slice's key factory; it mirrors `taskBoardKeys.all`.
 */
const taskBoardRoot = (scopeKey: QueryScope): QueryKey => ["task-board", scopeKey ?? "none"];

/** Does this `safety.changed` concern fleet insurance? */
export function isInsuranceEvent(event: Pick<SafetyChangedEvent, "area">): boolean {
  return event.area === INSURANCE_AREA;
}

/**
 * The fleet-insurance roots one insurance `safety.changed` makes stale, by
 * `entity`; a read finishing (`insurance_document.read`) is a document change.
 * A bulk change or an entity this client doesn't know refetches the whole
 * slice. Every insurance change also refetches the truck / trailer insurance
 * cards and the compliance items (`outsideInsuranceKeys`), and
 * `insurance_policy.liability_ended` the task board too.
 *
 * `insurance_report.billed` / `.reconciled` and `insurance_schedule.exported`
 * arrive with `entity: "insurance_usage_report"`, so the reports refetch.
 */
export function insuranceKeysForEvent(
  scopeKey: QueryScope,
  event: Pick<SafetyChangedEvent, "entity" | "kind">,
): QueryKey[] {
  const own = ownKeys(scopeKey, event);
  const tasks = event.kind === LIABILITY_ENDED_KIND ? [taskBoardRoot(scopeKey)] : [];
  return [...own, ...outsideInsuranceKeys(scopeKey), ...tasks];
}

function ownKeys(
  scopeKey: QueryScope,
  { entity, kind }: Pick<SafetyChangedEvent, "entity" | "kind">,
): QueryKey[] {
  if (kind === BULK_KIND) return [fleetInsuranceKeys.all(scopeKey)];
  switch (entity) {
    case "insurance_policy":
      return [
        fleetInsuranceKeys.policiesAll(scopeKey),
        fleetInsuranceKeys.coverages(scopeKey),
        fleetInsuranceKeys.sub(scopeKey, "coverage-lookup"),
        fleetInsuranceKeys.liability(scopeKey),
      ];
    case "unit_insurance_notice":
      return [fleetInsuranceKeys.noticesAll(scopeKey)];
    case "insurance_usage_report":
      return [fleetInsuranceKeys.reportsAll(scopeKey)];
    case "insurance_document":
      return [
        fleetInsuranceKeys.documentsAll(scopeKey),
        fleetInsuranceKeys.scheduleCheck(scopeKey),
      ];
    case "fmcsa_insurance_filing":
    case "insurance_liability_check":
      return [fleetInsuranceKeys.liability(scopeKey)];
    default:
      return [fleetInsuranceKeys.all(scopeKey)];
  }
}

/** A burst (one message per changed record) refetches once. */
export const INSURANCE_REFETCH_DEBOUNCE_MS = 300;

/** A steady stream never quiets for the debounce window — flush at least this often. */
export const INSURANCE_REFETCH_MAX_WAIT_MS = 2000;

/**
 * Trailing-edge debounce that collects the keys of every insurance event in
 * the window and invalidates each once. Keyed by company: a switch mid-window
 * drops the old company's pending keys. `maxWaitMs` caps how long a steady
 * stream can hold the refetch back.
 */
export function createInsuranceRefetcher(
  queryClient: QueryClient,
  delayMs: number = INSURANCE_REFETCH_DEBOUNCE_MS,
  maxWaitMs: number = INSURANCE_REFETCH_MAX_WAIT_MS,
) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pendingCompanyId: QueryScope = null;
  let firstScheduledAt: number | null = null;
  const pending = new Map<string, QueryKey>();

  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    pendingCompanyId = null;
    firstScheduledAt = null;
    pending.clear();
  };

  const flush = () => {
    const keys = [...pending.values()];
    cancel();
    keys.forEach((queryKey) => void queryClient.invalidateQueries({ queryKey }));
  };

  const schedule = (scopeKey: QueryScope, event: Pick<SafetyChangedEvent, "entity" | "kind">) => {
    if (pendingCompanyId !== null && pendingCompanyId !== scopeKey) cancel();
    if (timer !== null) clearTimeout(timer);
    for (const queryKey of insuranceKeysForEvent(scopeKey, event)) {
      pending.set(JSON.stringify(queryKey), queryKey);
    }
    const now = Date.now();
    firstScheduledAt ??= now;
    pendingCompanyId = scopeKey;
    const untilMaxWait = firstScheduledAt + maxWaitMs - now;
    timer = setTimeout(flush, Math.max(0, Math.min(delayMs, untilMaxWait)));
  };

  return { schedule, cancel };
}
