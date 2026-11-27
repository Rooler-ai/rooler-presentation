import type { MeOrganizationItem } from "@/shared/api/generated/models";
import { API_ENDPOINTS } from "@/shared/config/api-endpoints";

import { fetchAuthApiServer, type AuthApiServerFailure } from "./fetch-auth-api-server";

/** `ok` with the list, or the typed failure of `fetchAuthApiServer` (status / url / cause). */
export type MyOrganizationsServerResult =
  { ok: true; organizations: MeOrganizationItem[] } | AuthApiServerFailure;

/**
 * GET /auth/me/organizations with the AuthKit access token — bearer-only: every
 * organization the account is an active member of, whatever organization the
 * token is on. The generated client (`authenticationGetMyOrganizations`) is the
 * browser's; this is the server twin for the org layout and the switch-org
 * route, called only when the org segment is not the session's organization
 * (a deep link into another organization of the user), so the common
 * bootstrap stays one request.
 */
export const fetchMyOrganizationsServer = async (): Promise<MyOrganizationsServerResult> => {
  const result = await fetchAuthApiServer<MeOrganizationItem[]>(
    API_ENDPOINTS.AUTH.ME_ORGANIZATIONS,
    "auth_organizations_server",
  );
  return result.ok ? { ok: true, organizations: result.data } : result;
};
