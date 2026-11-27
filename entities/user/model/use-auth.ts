"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuth as useAuthKit, useAccessToken } from "@workos-inc/authkit-nextjs/components";
import { authenticationGetCurrentContext } from "@/shared/api/generated/authentication/authentication";
import type { MeOrganizationItem } from "@/shared/api/generated/models";
import { queryClient } from "@/shared/api/query-client";
import { AUTH_ME_QUERY_KEY, AUTH_ME_STALE_TIME_MS } from "@/shared/auth/auth-query-key";
import { getLogoutReturnTo } from "@/shared/auth/logout-return-to";
import { orgSwitchRootHref } from "@/shared/auth/org-session-switch";
import { signOutAction } from "@/shared/auth/sign-out.action";
import { breadcrumb, reportError } from "@/shared/lib";
import { resetAnalyticsIdentity } from "@/shared/lib/posthog";
import { scopedHref } from "@/shared/tenancy";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import { mergeAuthMe } from "../lib/merge-auth-me";
import { type AuthMeCachePayload, clearClientSession } from "./session-api";

/**
 * The raw org context (`GET /auth/me/context`), held as-is in the cache —
 * `mergeAuthMe` carries only an omitted `plan` / `user_features` over.
 *
 * No 401 → refresh → retry → hard sign-out for this call: a 401 here is the
 * backend's access decision (doc 12 §1.1 "Organization not found" / "Token has
 * no organisation scope"), not an expired token — the proxy refreshed the
 * session before the document was served and AuthKit refreshes ahead of
 * expiry. With the refresh, the No Access card at `/` (which renders `useMe()`
 * through the root providers) would bounce the session to /login, back to `/`
 * and around again every few seconds; without it the query settles in
 * `isError` and the server-rendered card stays.
 */
export const fetchAuthMe = async (accessToken: string): Promise<AuthMeCachePayload> => {
  const data = await authenticationGetCurrentContext({
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    skipAuthRefresh: true,
  });
  return mergeAuthMe(data, queryClient.getQueryData<AuthMeCachePayload>(AUTH_ME_QUERY_KEY));
};

/**
 * Redirect after auth: the organization's live board over every company
 * (`/{orgSlug}/dispatch/live-board`, no `?company=`). The uuid stands in for
 * a missing slug — the `[org]` layout redirects it to the slug.
 */
export const getPostAuthAppHref = (me: AuthMeCachePayload | undefined): string => {
  const segment = me?.organization?.slug || me?.organization?.uuid;
  return segment ? scopedHref(segment, "/dispatch/live-board") : "/";
};

/**
 * The org context — user, organization, role + permissions, accessible
 * companies with their features, plan — single source of truth for business
 * data. The one fetching observer: everything else reads the cache.
 */
export const useAuthMeQuery = () => {
  const { user } = useAuthKit();
  const { accessToken } = useAccessToken();

  return useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: () => fetchAuthMe(accessToken!),
    retry: false,
    staleTime: AUTH_ME_STALE_TIME_MS,
    enabled: !!user && !!accessToken,
  });
};

export const useIsAuthenticated = (): boolean => {
  const { user } = useAuthKit();
  return !!user;
};

export const useLogout = () => {
  return useMutation({
    mutationKey: ["logout"],
    mutationFn: async () => {
      await signOutAction(getLogoutReturnTo());
    },
    onError: (err) => {
      // A failed signOut (WorkOS returnTo allowlist, network) used to leave the
      // cookie alive with an already-wiped cache and no trace (F058). Report,
      // then hard-navigate: /login re-enters AuthKit and settles the session
      // either way.
      reportError(err, { tags: { flow: "logout" } });
      window.location.assign("/login");
    },
    // Clearing in `onMutate` wiped the cache before signOut had a chance to
    // fail — the "empty shell" flash from F058. Settled = after the outcome.
    onSettled: () => {
      clearClientSession();
      // Identify persists in a cookie; without this the next login on the
      // same browser would chain onto the previous person's event stream.
      resetAnalyticsIdentity();
    },
  });
};

/**
 * Switch the WorkOS session to another organization of the user and land on
 * its root — `/{slug}`: the `[org]` layout picks the first readable section,
 * and no `?company=` means every company of the new organization.
 *
 * A full document navigation to `/api/auth/switch-org` — the Route Handler
 * that also serves a deep link into another organization — not AuthKit's
 * client `switchToOrganization`. That server action can only end in a
 * `redirect()`, which Next hands to the RedirectBoundary by REJECTING the
 * action promise, so every successful switch would read as a failure here
 * (toast, report) while the router soft-navigates to `/{slug}` with the OLD
 * access token still in AuthKit's store and the axios singleton — the session
 * id survives a refresh, so `useAccessToken` keeps it — and the new
 * organization's context would be served org A's rows (§1.2 403s, cross-org
 * data) until the next refresh. The handler refreshes the session for the
 * target organization and answers a 307 with the rotated cookie; the fresh
 * document drops the token, the realtime socket, every cache and legacy
 * store at once while `ApiTokenSync` seeds the new token on the way back —
 * `clearClientSession()` by construction, and one code path for both ways
 * into an organization.
 *
 * The mutation never settles: `isPending` holds the row's spinner until the
 * document leaves. The backend's own refusals (doc 12 §1.1: 401 "Organization
 * not found", 403 "not an active member") surface on the new document's
 * `/auth/me/context` and land on the No Access card at `/`.
 */
export const useSwitchOrganization = () =>
  useMutation({
    mutationKey: ["switch-organization"],
    mutationFn: async (target: MeOrganizationItem): Promise<never> => {
      if (!target.workos_org_id) {
        // The switcher never offers such a row; a programmatic caller gets the toast.
        throw new Error(`Organization "${target.slug}" has no WorkOS organization id to switch to`);
      }
      breadcrumb("auth", "organization switch", {
        organization_uuid: target.uuid,
        slug: target.slug,
      });
      window.location.assign(orgSwitchRootHref(target));
      return new Promise<never>(() => undefined);
    },
    onError: (error, target) => {
      reportError(error, {
        tags: {
          flow: "organization_switch",
          organization_uuid: target.uuid,
          workos_org_id: target.workos_org_id ?? undefined,
        },
      });
      showApiErrorToast(error, "Could not switch organization. Please try again.");
    },
  });
