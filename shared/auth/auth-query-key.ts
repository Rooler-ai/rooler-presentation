/**
 * The one TanStack Query key of `GET /auth/me/context` (`MeOrgContextResponse`):
 * organization, org-wide role + permissions, accessible companies. Organization-
 * independent by construction — an org switch is a fresh document.
 */
export const AUTH_ME_QUERY_KEY = ["auth", "me"] as const;

export const AUTH_ME_STALE_TIME_MS = 5 * 60 * 1000;
