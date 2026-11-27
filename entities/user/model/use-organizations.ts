"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuth as useAuthKit } from "@workos-inc/authkit-nextjs/components";

import { authenticationGetMyOrganizations } from "@/shared/api/generated/authentication/authentication";
import type { MeOrganizationItem } from "@/shared/api/generated/models";

/**
 * `GET /auth/me/organizations` — every organization the user is an active
 * member of (the org switcher's list). Bearer-only: the answer depends on
 * neither the organization in the path nor `X-Company-IDs`, so the key has
 * no scope segment and sits on BOTH keep-lists of
 * `widgets/tenant-shell/lib/selection-independent-keys.ts` (the literal
 * there must match this constant).
 */
export const AUTH_ORGANIZATIONS_QUERY_KEY = ["auth", "organizations"] as const;

/**
 * The user's organizations, fetched once per document: memberships change on
 * the backend's side only, and an organization switch reloads the document.
 * Enabled as soon as AuthKit has a user — the axios client waits for the
 * access token itself.
 */
export const useMyOrganizationsQuery = () => {
  const { user } = useAuthKit();

  return useQuery({
    queryKey: AUTH_ORGANIZATIONS_QUERY_KEY,
    // No 401 → refresh → retry → hard sign-out for this call: the No Access
    // card offers this list to a session whose organization the backend
    // rejects, and if the backend rejects the same bearer here as well the
    // card must still render (with Sign out alone) instead of bouncing the
    // session to /login and back forever.
    queryFn: () => authenticationGetMyOrganizations({ skipAuthRefresh: true }),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
    enabled: !!user,
  });
};

/**
 * The organization the session is in, as far as the client knows it: the
 * context's uuid (under `/[org]`, or from the auth-me cache on a global route)
 * and the WorkOS id AuthKit holds for the session. The second is what remains
 * when the backend rejected the session (the No Access card has no context):
 * without it the organization the session is already on would be offered as
 * a switch target, and picking it would only land on the same card again.
 */
export interface CurrentOrganizationRef {
  uuid?: string | null;
  workosOrgId?: string | null;
}

/** Is this row the organization the session is in — by backend uuid, else by WorkOS id? */
export const isCurrentOrganization = (
  organization: Pick<MeOrganizationItem, "uuid" | "workos_org_id">,
  current: CurrentOrganizationRef,
): boolean =>
  (!!current.uuid && organization.uuid === current.uuid) ||
  (!!current.workosOrgId && organization.workos_org_id === current.workosOrgId);

/**
 * The organizations a switch can target: every row but the current one, and
 * only those with a WorkOS organization id — without one there is no session
 * to switch to, so the row is not offered.
 */
export const otherOrganizations = (
  list: readonly MeOrganizationItem[],
  current: CurrentOrganizationRef,
): MeOrganizationItem[] =>
  list.filter(
    (organization) =>
      !isCurrentOrganization(organization, current) && Boolean(organization.workos_org_id),
  );

/** The switcher's rows: the current organization first, then the targets by name. */
export const orderOrganizations = (
  list: readonly MeOrganizationItem[],
  current: CurrentOrganizationRef,
): MeOrganizationItem[] => {
  const currentRows = list.filter((organization) => isCurrentOrganization(organization, current));
  const others = otherOrganizations(list, current).sort((a, b) => a.name.localeCompare(b.name));
  return [...currentRows, ...others];
};
