import type { QueryClient } from "@tanstack/react-query";
import type { SafetyChangedArea } from "@/shared/realtime/types";
import { inspectionsKeys } from "../api/query-keys";
import type { QueryScope } from "@/shared/api/create-query-keys";

/**
 * Areas of `safety.changed` that can make the inspection cache stale (crashes
 * feed the "needs a person" queue). Claims, incident files, legal hold and
 * events (and fleet insurance) never change an inspection, a violation, its
 * close-out, a match or a DataQs request, so they are skipped.
 */
const INSPECTION_CACHE_AREAS: ReadonlySet<SafetyChangedArea> = new Set<SafetyChangedArea>([
  "inspections",
  "violations",
  "crashes",
  "disputes",
  "compliance",
  "summary",
  // A pay decision moves the inspection's Pay card and pay close-out (handoff 12 §5).
  "pay_decisions",
]);

/** Does a `safety.changed` of this `area` need the inspection cache refetched? */
export function touchesInspectionCache(area: SafetyChangedArea): boolean {
  return INSPECTION_CACHE_AREAS.has(area);
}

/** A burst of `safety.changed` (a nightly import, a bulk resolve) refetches once. */
export const SAFETY_REFETCH_DEBOUNCE_MS = 300;

/** A steady stream never quiets for the debounce window — flush at least this often. */
export const SAFETY_REFETCH_MAX_WAIT_MS = 2000;

/**
 * Everything a `safety.changed` can make stale. The message names no driver or
 * truck, so the whole safety cache goes: `inspectionsKeys.all` covers the
 * lists, detail, violations, close-out, truck summary, driver tabs and
 * the "needs a person" matches; the truck overview cards read the same data.
 * `["trucks", cid, "overview"]` is spelled out (as in `use-close-out.ts`) —
 * features don't import each other's key factories.
 */
export function invalidateSafetyQueries(queryClient: QueryClient, scopeKey: QueryScope): void {
  void queryClient.invalidateQueries({ queryKey: inspectionsKeys.all(scopeKey) });
  void queryClient.invalidateQueries({ queryKey: ["trucks", scopeKey ?? "none", "overview"] });
}

/**
 * Trailing-edge debounce over `invalidateSafetyQueries`, keyed by company so a
 * company switch mid-window never refetches the old tenant into the new one.
 * `maxWaitMs` caps how long a burst can hold the refetch back: a steady stream
 * (a long import) still flushes every `maxWaitMs` instead of never.
 */
export function createSafetyRefetcher(
  queryClient: QueryClient,
  delayMs: number = SAFETY_REFETCH_DEBOUNCE_MS,
  maxWaitMs: number = SAFETY_REFETCH_MAX_WAIT_MS,
) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pendingCompanyId: QueryScope = null;
  /** When the first `schedule` of the pending window came in. */
  let firstScheduledAt: number | null = null;

  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    pendingCompanyId = null;
    firstScheduledAt = null;
  };

  const flush = (scopeKey: QueryScope) => {
    cancel();
    invalidateSafetyQueries(queryClient, scopeKey);
  };

  const schedule = (scopeKey: QueryScope) => {
    if (pendingCompanyId !== null && pendingCompanyId !== scopeKey) cancel();
    if (timer !== null) clearTimeout(timer);
    const now = Date.now();
    firstScheduledAt ??= now;
    pendingCompanyId = scopeKey;
    const untilMaxWait = firstScheduledAt + maxWaitMs - now;
    timer = setTimeout(() => flush(scopeKey), Math.max(0, Math.min(delayMs, untilMaxWait)));
  };

  return { schedule, cancel };
}
