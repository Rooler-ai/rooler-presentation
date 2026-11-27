import type {
  CompanyFeaturesRead,
  FeatureKey,
  LockedFeatureRead,
  PlanKey,
} from "@/shared/api/generated/models";

/**
 * One outcome per feature key (ADR 0005 §6):
 *
 * - `loading` — the auth/me cache has not resolved yet. Render the loading
 *   slot; never treat it as "off".
 * - `error`   — auth/me failed. Gated UI stays hidden (fail closed); the
 *   app-level auth handling takes over.
 * - `enabled` — every selected company (or the person) has the feature.
 * - `locked`  — released, but not in the plan for at least one selected
 *   company: show it with an upgrade prompt for `requiredPlan`.
 * - `hidden`  — in neither list for at least one selected company: not
 *   released there. Nothing is rendered and a direct URL is a 404, so the
 *   customer never learns the feature exists.
 */
export type FeatureAccessStatus = "loading" | "error" | "enabled" | "locked" | "hidden";

export interface FeatureAccess {
  status: FeatureAccessStatus;
  /** Only with `locked`; null when the backend did not name a plan (or the selected companies disagree). */
  requiredPlan?: PlanKey | null;
}

/**
 * What the resolver needs from the auth/me cache for the current selection:
 * ONE block — a company's own, or the fold of several
 * (`foldSelectionFeatures`), so every reader keeps a single-block contract.
 */
export interface FeatureAccessSource {
  /** `undefined` while the cache has no payload yet. */
  features: CompanyFeaturesRead | undefined;
  /** Person-scoped keys — count as enabled in every company. */
  userFeatures: FeatureKey[] | undefined;
  /** The auth/me query is in its error state. */
  isError?: boolean;
}

export const FEATURE_LOADING: FeatureAccess = { status: "loading" };
export const FEATURE_ERROR: FeatureAccess = { status: "error" };
export const FEATURE_ENABLED: FeatureAccess = { status: "enabled" };
export const FEATURE_HIDDEN: FeatureAccess = { status: "hidden" };

/** The block of "nothing": every key hidden, no caps. Shared so a fold of zero blocks is referentially stable. */
const EMPTY_FEATURES: CompanyFeaturesRead = Object.freeze({
  enabled: [],
  locked: [],
  limits: {},
});

const isEnabledIn = (block: CompanyFeaturesRead, key: FeatureKey): boolean =>
  block.enabled?.includes(key) ?? false;

const lockIn = (block: CompanyFeaturesRead, key: FeatureKey): LockedFeatureRead | undefined =>
  block.locked?.find((entry) => entry.key === key);

/**
 * The plan to offer for a key locked somewhere in the selection: the one plan
 * every locking company names, else `null` — the prompt then names no plan
 * rather than a plan that unlocks only part of the selection. A company
 * where the key is enabled does not vote.
 */
const agreedRequiredPlan = (
  blocks: readonly CompanyFeaturesRead[],
  key: FeatureKey,
): PlanKey | null => {
  let agreed: PlanKey | null | undefined;
  for (const block of blocks) {
    const lock = lockIn(block, key);
    if (!lock) continue;
    const plan = lock.required_plan ?? null;
    if (agreed === undefined) agreed = plan;
    else if (agreed !== plan) return null;
  }
  return agreed ?? null;
};

/**
 * One synthetic block for a company selection — the only place the
 * multi-company rule lives. It mirrors the backend's gate for a request
 * under `X-Company-IDs: a,b` (doc 12 §2.18): the feature must be enabled in
 * EVERY selected company (hidden in any → 404, plan-locked in any → 402).
 *
 * - `enabled`: keys in every block's `enabled`.
 * - `locked`: keys in every block's `enabled ∪ locked` that are not enabled
 *   everywhere — released to all, bought by some. `required_plan` is the plan
 *   every locker agrees on, else `null` (FE policy, to confirm with BE).
 * - anything else is hidden; zero blocks (nothing selected, or a selection
 *   outside the accessible companies) hide everything — fail closed.
 * - `limits` are NOT folded (FE policy, to confirm with BE): one company
 *   keeps its map; several yield `{}`, so `resolveFeatureLimit` answers
 *   `null` and the backend's `402 limit_reached` stays the enforcement.
 *
 * One block is returned as is, so a single-company selection is referentially
 * stable and reads exactly what the backend sent.
 */
export const foldSelectionFeatures = (
  blocks: readonly CompanyFeaturesRead[],
): CompanyFeaturesRead => {
  const [first, ...rest] = blocks;
  if (!first) return EMPTY_FEATURES;
  if (rest.length === 0) return first;

  // Anything absent from the first block's two lists is hidden there, hence
  // hidden in the fold — its keys are the only candidates.
  const candidates = new Set<FeatureKey>([
    ...(first.enabled ?? []),
    ...(first.locked ?? []).map((entry) => entry.key),
  ]);
  const enabled: FeatureKey[] = [];
  const locked: LockedFeatureRead[] = [];
  for (const key of candidates) {
    if (blocks.every((block) => isEnabledIn(block, key))) {
      enabled.push(key);
      continue;
    }
    const releasedEverywhere = blocks.every(
      (block) => isEnabledIn(block, key) || lockIn(block, key) !== undefined,
    );
    if (releasedEverywhere) locked.push({ key, required_plan: agreedRequiredPlan(blocks, key) });
  }
  return { enabled, locked, limits: {} };
};

/**
 * Pure resolution of one key against the selection's feature block. Unknown
 * keys in the payload are simply never matched (ADR 0005 §9: unknown data is
 * ignored, the response is never validated strictly), and a key missing from
 * both lists is `hidden`.
 */
export const resolveFeatureAccess = (
  source: FeatureAccessSource,
  key: FeatureKey,
): FeatureAccess => {
  if (source.isError) return FEATURE_ERROR;
  if (source.features === undefined) return FEATURE_LOADING;
  if (source.userFeatures?.includes(key)) return FEATURE_ENABLED;
  if (isEnabledIn(source.features, key)) return FEATURE_ENABLED;
  const locked = lockIn(source.features, key);
  if (locked) return { status: "locked", requiredPlan: locked.required_plan ?? null };
  return FEATURE_HIDDEN;
};

/**
 * Plan cap by name: a number, `null` for "no cap" (missing key — also every
 * key under a multi-company selection, see `foldSelectionFeatures`),
 * `undefined` while loading. Limit names are plain strings on the wire until
 * the backend publishes an enum — see ADR 0005 §12.
 */
export const resolveFeatureLimit = (
  source: FeatureAccessSource,
  limit: string,
): number | null | undefined => {
  if (source.features === undefined) return undefined;
  const value = source.features.limits?.[limit];
  return typeof value === "number" ? value : null;
};
