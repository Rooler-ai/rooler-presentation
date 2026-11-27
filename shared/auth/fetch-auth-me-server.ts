import type { MeOrgContextResponse } from "@/shared/api/types";
import { API_ENDPOINTS } from "@/shared/config/api-endpoints";

import { fetchAuthApiServer, type AuthApiServerFailure } from "./fetch-auth-api-server";

/** The raw context, as the client cache holds it — no per-company shaping on the server. */
export type AuthMeServerPayload = MeOrgContextResponse;

/** `ok` with the context, or the typed failure of `fetchAuthApiServer` (status / url / cause). */
export type AuthMeServerResult = { ok: true; me: AuthMeServerPayload } | AuthApiServerFailure;

/**
 * Server-side bootstrap (GET /auth/me/context) with the AuthKit access token.
 * No company header: the context is the organization's and carries every
 * accessible company, so one answer serves any selection.
 */
export const fetchAuthMeServer = async (): Promise<AuthMeServerResult> => {
  const result = await fetchAuthApiServer<MeOrgContextResponse>(
    API_ENDPOINTS.AUTH.ME_CONTEXT,
    "auth_me_server",
  );
  return result.ok ? { ok: true, me: result.data } : result;
};
