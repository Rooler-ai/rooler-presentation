import { queryClient } from "@/shared/api/query-client";
import type { MeOrgContextResponse } from "@/shared/api/types";
import { AUTH_ME_QUERY_KEY } from "@/shared/auth/auth-query-key";

/**
 * What `['auth','me']` holds: the raw `GET /auth/me/context` answer. Role and
 * permissions are organization-wide, so nothing here is shaped per company.
 * The context is read-only on the client — the user is edited through the
 * profile query (`features/user`) and the next context fetch; a cache
 * writer that only round-trips the name parts would lose any other field.
 */
export type AuthMeCachePayload = MeOrgContextResponse;

/** Clear /me snapshot only. */
export const clearAuthMeCache = (): void => {
  queryClient.removeQueries({ queryKey: AUTH_ME_QUERY_KEY });
};

/** Clear client cache (after logout). */
export const clearClientSession = (): void => {
  clearAuthMeCache();
  queryClient.clear();
};

/** Full session clear — AuthKit handles cookie cleanup via signOut(). */
export const clearSession = async (): Promise<void> => {
  clearClientSession();
};
