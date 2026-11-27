import type { FeatureKey, PlanKey } from "@/shared/api/generated/models";

import type { FeatureAccess } from "./resolve-feature-access";

/** `(key) => outcome` — a bound `featureAccessOf`, or a memoised map in a component. */
export type FeatureAccessLookup = (key: FeatureKey) => FeatureAccess;

/**
 * The one outcome for a navigation entry that needs ALL of `required`
 * (ADR 0005 §5): `shown` when every key is enabled, `locked` when the rest
 * are enabled but at least one is plan-locked (the entry stays, with a lock
 * badge that opens the upgrade prompt), `hidden` otherwise. No keys → shown.
 *
 * Fail closed: `loading` and `error` hide. Unlike permissions, where an
 * unresolved cache is treated as "allow" to avoid a flash-redirect, an
 * unreleased feature must never flash into view — and the tenant layout
 * seeds the cache on the server, so the loading case is not visible anyway.
 */
export const hasAnyFeature = (
  lookup: FeatureAccessLookup,
  required: readonly FeatureKey[] | undefined,
): { state: "shown" } | { state: "locked"; requiredPlan: PlanKey | null } | { state: "hidden" } => {
  if (!required?.length) return { state: "shown" };
  let locked: { state: "locked"; requiredPlan: PlanKey | null } | null = null;
  for (const key of required) {
    const access = lookup(key);
    if (access.status === "enabled") continue;
    if (access.status === "locked") {
      locked ??= { state: "locked", requiredPlan: access.requiredPlan ?? null };
      continue;
    }
    return { state: "hidden" };
  }
  return locked ?? { state: "shown" };
};

/**
 * Drops the entries a company must not see and tags the plan-locked ones —
 * for sidebar groups, palette groups, "Create new" targets. `locked` is
 * attached to the item so the renderer can badge it.
 */
export const filterByFeatures = <T extends { requiredFeatures?: readonly FeatureKey[] }>(
  items: readonly T[],
  lookup: FeatureAccessLookup,
): (T & { locked?: { requiredPlan: PlanKey | null } })[] => {
  const result: (T & { locked?: { requiredPlan: PlanKey | null } })[] = [];
  for (const item of items) {
    const outcome = hasAnyFeature(lookup, item.requiredFeatures);
    if (outcome.state === "hidden") continue;
    result.push(
      outcome.state === "locked"
        ? { ...item, locked: { requiredPlan: outcome.requiredPlan } }
        : item,
    );
  }
  return result;
};
