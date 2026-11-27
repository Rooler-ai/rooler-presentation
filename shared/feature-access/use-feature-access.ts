"use client";

import { useMemo } from "react";

import type { FeatureKey, PlanKey } from "@/shared/api/generated/models";
import { queryClient } from "@/shared/api/query-client";
import type { MeOrgContextResponse } from "@/shared/api/types";
import { authMeStateOf, useAuthMeState } from "@/shared/auth/auth-me-cache";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";
import { resolveAuthMeFeatures, type ResolvedAuthMeFeatures } from "@/shared/auth/me-context";
import {
  readScopeFromLocation,
  useCompanySelection,
  type CompanySelection,
} from "@/shared/tenancy";

import {
  foldSelectionFeatures,
  resolveFeatureAccess,
  resolveFeatureLimit,
  type FeatureAccess,
  type FeatureAccessSource,
} from "./resolve-feature-access";

type SelectionFeatureSource = FeatureAccessSource & { plan: PlanKey | null | undefined };

/** The selection's blocks folded into the one-block source every resolver reads. */
const toFeatureSource = (
  resolved: ResolvedAuthMeFeatures,
  isError: boolean,
): SelectionFeatureSource => ({
  features: resolved.blocks && foldSelectionFeatures(resolved.blocks),
  userFeatures: resolved.userFeatures,
  plan: resolved.plan,
  isError,
});

/**
 * Reads the auth/me cache through `useAuthMeState` — a cache listener with
 * the query's error flag, never an observer — exactly like `useCan`:
 * `useAuthMeQuery` (`entities/user`) is the single fetching observer and
 * `shared` never imports upward.
 *
 * The scope is the URL's company selection (`?company=`, absent = every
 * accessible company) — the same source the request it guards is sent with
 * (`X-Company-IDs`), so a gate and its request always describe the same
 * companies. Several selected companies are folded with the backend's rule
 * (`foldSelectionFeatures`); the plan is the organization's.
 */
const useTenantFeatureSource = (): SelectionFeatureSource => {
  const { data, isError } = useAuthMeState<MeOrgContextResponse>();
  const selection = useCompanySelection();

  return useMemo(
    () => toFeatureSource(resolveAuthMeFeatures(data, selection), isError),
    [data, isError, selection],
  );
};

/** The full outcome for one key — for call sites that render `locked` differently from `hidden`. */
export const useFeatureAccess = (key: FeatureKey): FeatureAccess => {
  const source = useTenantFeatureSource();
  return useMemo(() => resolveFeatureAccess(source, key), [source, key]);
};

/**
 * Shorthand: `true` only for `enabled`, `false` for `locked` / `hidden` /
 * `error`, `undefined` while loading — so a caller can keep a loading state
 * instead of flashing the "off" branch.
 */
export const useFeature = (key: FeatureKey): boolean | undefined => {
  const { status } = useFeatureAccess(key);
  if (status === "loading") return undefined;
  return status === "enabled";
};

/**
 * A `(key) => outcome` function over the selection's feature block, stable
 * while the block is — for filtering lists (`filterByFeatures`) without a
 * hook per entry.
 */
export const useFeatureAccessLookup = (): ((key: FeatureKey) => FeatureAccess) => {
  const source = useTenantFeatureSource();
  return useMemo(() => (key: FeatureKey) => resolveFeatureAccess(source, key), [source]);
};

/** Plan cap by name; `null` = no cap (always, under several companies), `undefined` while loading. */
export const useFeatureLimit = (limit: string): number | null | undefined => {
  const source = useTenantFeatureSource();
  return resolveFeatureLimit(source, limit);
};

/** The organization's plan; `null` when it has none, `undefined` while loading. */
export const usePlan = (): PlanKey | null | undefined => useTenantFeatureSource().plan;

/**
 * The scope the hooks resolve, read off the live URL for non-React code: the
 * URL's `?company=` selection; `null` on the server (no selection = every
 * accessible company).
 */
const liveSelection = (): CompanySelection | null => readScopeFromLocation()?.selection ?? null;

/**
 * Non-hook outcome (e.g. inside `mutationFn`, a handler, an interceptor) —
 * the `canDo` counterpart. Without a `selection` it reads the live URL's
 * (`liveSelection`), i.e. the same scope the hooks resolve; pass one when
 * the check concerns other companies than the page's.
 */
export const featureAccessOf = (
  key: FeatureKey,
  selection: CompanySelection | null = liveSelection(),
): FeatureAccess => {
  const state = authMeStateOf(queryClient.getQueryState<MeOrgContextResponse>(AUTH_ME_QUERY_KEY));
  return resolveFeatureAccess(
    toFeatureSource(resolveAuthMeFeatures(state.data, selection), state.isError),
    key,
  );
};

/** Non-hook shorthand: `true` only for `enabled`. */
export const hasFeature = (key: FeatureKey, selection?: CompanySelection | null): boolean =>
  featureAccessOf(key, selection).status === "enabled";
