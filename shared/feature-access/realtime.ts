"use client";

import { useEffect } from "react";
import type { QueryClient } from "@tanstack/react-query";

import { authenticationGetCurrentFeatures } from "@/shared/api/generated/authentication/authentication";
import type { MeFeaturesResponse } from "@/shared/api/generated/models";
import type { MeOrgContextResponse } from "@/shared/api/types";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";
import { breadcrumb, reportError } from "@/shared/lib/monitoring";
import { realtimeEventBus } from "@/shared/realtime/event-bus";
import type { CompanyFeaturesChangedNotification } from "@/shared/realtime/types";

/**
 * Folds a fresh `GET /auth/me/features` answer into the auth/me cache: the
 * company named by `company_id` (its uuid, the same value as
 * `companies[].uuid`) gets the new `features` block, the payload the new
 * organization `plan` and `user_features`. Everything else — user,
 * organization, role, permissions, the other companies — is untouched, so
 * every `useFeatureAccess` observer re-renders and nothing else does. A
 * `null` plan in the answer keeps the cached one: the context is the
 * authority for the organization's tier. Exported for tests.
 */
export const applyFeaturesToAuthMeCache = (
  queryClient: QueryClient,
  fresh: MeFeaturesResponse,
): void => {
  queryClient.setQueryData<MeOrgContextResponse>(AUTH_ME_QUERY_KEY, (old) => {
    if (!old) return old;
    return {
      ...old,
      plan: fresh.plan ?? old.plan ?? null,
      user_features: fresh.user_features ?? old.user_features,
      companies: old.companies.map((company) =>
        company.uuid === fresh.company_id
          ? { ...company, features: fresh.features ?? company.features }
          : company,
      ),
    };
  });
};

/**
 * One `company.features_changed` event: refetch that company's block —
 * `GET /auth/me/features?company_uuid=` is the cheap, single-company read and
 * the explicit param keeps the endpoint from answering 422 under a
 * multi-company `X-Company-IDs` — and patch the cache. A failed read falls
 * back to invalidating auth/me so the next context fetch carries the change.
 *
 * Acted on for ANY company in the cached `companies[]`, whatever `?company=`
 * selects: the cache holds every accessible company's block, a selection
 * change is a shallow URL replace that never refetches the context, and the
 * fold reads every selected block — one ignored while its company was out of
 * the selection would stay stale until the next bootstrap. A `company_id`
 * outside the cache is not ours (access grants arrive through the reconnect
 * path, not here) and only leaves a breadcrumb. Exported for tests.
 */
export const handleFeaturesChanged = (
  queryClient: QueryClient,
  payload: CompanyFeaturesChangedNotification,
): Promise<void> => {
  const known = queryClient
    .getQueryData<MeOrgContextResponse>(AUTH_ME_QUERY_KEY)
    ?.companies.some((company) => company.uuid === payload.company_id);
  if (!known) {
    breadcrumb("feature-access", "features_changed ignored", { company_id: payload.company_id });
    return Promise.resolve();
  }
  breadcrumb("feature-access", "company.features_changed", { company_id: payload.company_id });
  return authenticationGetCurrentFeatures({ company_uuid: payload.company_id })
    .then((fresh) => applyFeaturesToAuthMeCache(queryClient, fresh))
    .catch((error: unknown) => {
      reportError(error, { tags: { feature_access: "refetch" } });
      void queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
    });
};

/**
 * Keeps feature access live (ADR 0005 §4) for every accessible company —
 * see `handleFeaturesChanged`. Mounted once by `RealtimeProvider`, next to
 * the feature realtime hooks.
 */
export function useFeatureAccessRealtime(isReady: boolean) {
  useEffect(() => {
    if (!isReady) return;
    // The bus's second argument is the current scope, deliberately ignored:
    // the event is on the personal channel and concerns a company, not a
    // selection — the cache's `companies[]` decides whether it is ours.
    return realtimeEventBus.onNotification(
      "company.features_changed",
      (queryClient, _scope, payload) => {
        void handleFeaturesChanged(queryClient, payload);
      },
    );
  }, [isReady]);
}
