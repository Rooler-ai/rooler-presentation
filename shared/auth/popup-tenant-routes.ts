/**
 * Tenant sub-routes that render WITHOUT the TenantShell (no sidebar/header).
 * Used by [org]/layout.tsx to detect popup-window pages and bypass the shell,
 * while still keeping the server-side auth and organization checks.
 *
 * Each entry is matched as the second path segment after the org slug:
 *   /<orgSlug>/<segment>(/...)?
 */
export const TENANT_POPUP_ROUTE_SEGMENTS = new Set<string>(["batch-loads"]);

export const isTenantPopupPathname = (pathname: string): boolean => {
  const segments = pathname.split("/").filter(Boolean);
  const second = segments[1];
  return Boolean(second && TENANT_POPUP_ROUTE_SEGMENTS.has(second));
};
