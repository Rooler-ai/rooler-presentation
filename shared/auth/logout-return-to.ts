import { env } from "@/shared/config/env";

/**
 * Absolute post-logout URL for WorkOS `signOut({ returnTo })`.
 *
 * WorkOS only honours `return_to` when it is an absolute URL from the
 * "Sign-out redirects" allowlist; a relative "/login" is silently dropped and
 * the browser is sent to the environment's DEFAULT sign-out redirect instead
 * (which pointed at http://localhost:3000/login — a dead end in production).
 *
 * Anchored to NEXT_PUBLIC_WORKOS_REDIRECT_URI so each environment returns to
 * its own origin. The URL must be present in the WorkOS "Sign-out redirects"
 * list for that environment.
 */
export const getLogoutReturnTo = (): string => {
  const redirectUri = env.workosRedirectUri;
  return redirectUri ? new URL("/login", redirectUri).toString() : "/login";
};
