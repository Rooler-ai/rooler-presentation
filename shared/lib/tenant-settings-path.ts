/**
 * Personal (user) settings live under the organization
 * (`/{org}/settings/<tab>`); this is the app-relative half. Wrap it with
 * `scopedHref` / `useScopedHref` / `<ScopedLink>` so the link carries the
 * organization and the company selection.
 */
export function tenantSettingsPath(tab: string = "profile"): string {
  // Backward compatibility: map 'account' to 'profile'
  const targetTab = tab === "account" ? "profile" : tab;
  return `/settings/${targetTab}`;
}
